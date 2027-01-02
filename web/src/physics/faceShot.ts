import { prefersReducedMotion } from './motion';
import { snapdom } from '@zumer/snapdom';
import { outlineJoints, type Side } from '../utils/pageCurve';
import { scrollCopies } from './pageCopies';

/**
 * What is printed on one face of a leaf.
 */
export type Face = { side: Side; page: string; tabs: HTMLElement[] };

/**
 * The open book a face is photographed in.
 */
export type Book = { shell: HTMLElement; half: number; height: number; length: number; foot: number };

/**
 * Faces already photographed, newest last.
 */
const taken = new Map<string, Promise<HTMLCanvasElement>>();

/**
 * How many faces are kept.
 */
const KEPT = 24;

/**
 * Makes one page as it lies in the book.
 * @param html - Content of the page.
 * @param side - Which side of the spine it lies on.
 * @param width - Width of the page.
 * @returns The page.
 */
export function pageCopy(html: string, side: Side, width: number): HTMLDivElement {
    const corners = side === 'left' ? 'rounded-l-lg' : 'rounded-r-lg';
    const page = document.createElement('div');
    page.className = `sheet-page paper-sheet-${side} ${corners} flex flex-col overflow-hidden p-5 xl:p-6`;
    page.style.width = `${width}px`;
    page.innerHTML = html;
    const bend = document.createElement('div');
    bend.className = `page-bend page-bend-${side}`;
    page.appendChild(bend);
    return page;
}

/**
 * Photographs something in a studio off to one side of the book, where copies are styled like the real ones.
 * @param book - The open book.
 * @param element - What to photograph.
 * @returns The picture.
 */
export async function inStudio(book: Omit<Book, 'length' | 'foot'>, element: HTMLElement): Promise<HTMLCanvasElement> {
    const studio = document.createElement('div');
    studio.className = 'face-studio';
    studio.inert = true;
    studio.setAttribute('aria-hidden', 'true');
    Object.assign(studio.style, { width: `${book.half}px`, height: `${book.height}px` });
    studio.appendChild(element);
    book.shell.appendChild(studio);
    scrollCopies(studio);
    try {
        const scale = Math.min(window.devicePixelRatio, 2);
        return await snapdom.toCanvas(element.matches('nav') ? (element.firstElementChild as HTMLElement) : element, {
            dpr: scale,
            scale: 1,
            embedFonts: true,
        });
    } finally {
        studio.remove();
    }
}

/**
 * A print from those kept, or one made now.
 * @param key - What the print shows.
 * @param make - Makes it.
 * @returns The print.
 */
function kept(key: string, make: () => Promise<HTMLCanvasElement>): Promise<HTMLCanvasElement> {
    let print = taken.get(key);
    if (print) {
        taken.delete(key);
    } else {
        print = make();
        print.catch(() => taken.delete(key));
    }
    taken.set(key, print);
    for (const old of taken.keys()) {
        if (taken.size <= KEPT) break;
        taken.delete(old);
    }
    return print;
}

/**
 * The picture of one page.
 * @param book - The open book.
 * @param side - Which side it lies on.
 * @param html - Content of the page.
 * @returns The picture.
 */
export function printPage(book: Book, side: Side, html: string): Promise<HTMLCanvasElement> {
    const { theme } = document.documentElement.dataset;
    const key = [theme, book.half, book.height, side, html].join('|');
    return kept(key, () => inStudio(book, pageCopy(html, side, book.half)));
}

/**
 * The picture of one chapter tab.
 * @param book - The open book.
 * @param side - Which side it sticks out of.
 * @param tab - A copy of the tab.
 * @returns The picture.
 */
export function printTab(book: Book, side: Side, tab: HTMLElement): Promise<HTMLCanvasElement> {
    const { theme } = document.documentElement.dataset;
    const [, , wide, tall] = tab.dataset.at!.split(',').map(Number);
    const key = [theme, side, wide, tall, tab.className, tab.textContent, tab.getAttribute('style')].join('|');
    return kept(key, () => {
        const column = document.createElement('nav');
        const isPart = tab.classList.contains('section-tab');
        column.className = isPart ? 'section-tabs-foot' : `diary-tabs-col diary-tabs-col-${side}`;
        const copy = tab.cloneNode(true) as HTMLElement;
        Object.assign(copy.style, { width: `${wide}px`, height: `${tall}px`, visibility: 'visible' });
        if (isPart) Object.assign(copy.style, { position: 'static' });
        column.appendChild(copy);
        return inStudio(book, column);
    });
}

/**
 * An empty face: the paper of one side, as long as the leaf and its tabs.
 * @param book - The open book.
 * @param side - Which side it lies on.
 * @returns The face, and what draws on it in the pixels of the book.
 */
function paper(book: Book, side: Side) {
    const { half, height, length, foot } = book;
    const scale = Math.min(window.devicePixelRatio, 2);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(length * scale);
    canvas.height = Math.round((height + foot) * scale);
    const ink = canvas.getContext('2d')!;
    ink.scale(scale, scale);
    // The spine is at the left of a right-hand face and at the right of a left-hand one.
    const start = side === 'right' ? 0 : length - half;
    const outline = new Path2D();
    const joints = outlineJoints(side);
    joints.forEach(({ across, head }) => outline.lineTo(start + across * half, head));
    [...joints].reverse().forEach(({ across, foot }) => outline.lineTo(start + across * half, height - foot));
    return { canvas, ink, outline, start };
}

/**
 * A face with nothing written on it yet, for the moment before its print arrives.
 * @param book - The open book.
 * @param side - Which side it lies on.
 * @returns The face.
 */
export function blankFace(book: Book, side: Side): HTMLCanvasElement {
    const { canvas, ink, outline } = paper(book, side);
    ink.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--paper-bg').trim();
    ink.fill(outline);
    return canvas;
}

/**
 * Prints one face of a leaf: the page cut to its outline, and the tabs that stick out of it. Part tabs come out from
 * under the foot, so they are drawn before the page.
 * @param book - The open book.
 * @param face - What is on the face.
 * @returns The printed face.
 */
export async function printFace(book: Book, face: Face): Promise<HTMLCanvasElement> {
    const { half, height, length } = book;
    const { side, page, tabs } = face;
    const picture = await printPage(book, side, page);
    const tabPictures: HTMLCanvasElement[] = [];
    for (const tab of tabs) tabPictures.push(await printTab(book, side, tab));
    const { canvas, ink, outline, start } = paper(book, side);
    /**
     * Draws the tabs of one kind where they stand.
     * @param isPart - Part tabs, else chapter tabs.
     * @returns Nothing.
     */
    const drawTabs = (isPart: boolean) =>
        tabs.forEach((tab, index) => {
            if (tab.classList.contains('section-tab') !== isPart) return;
            const [from, top, wide, tall] = tab.dataset.at!.split(',').map(Number);
            ink.drawImage(tabPictures[index], side === 'right' ? from : length - from - wide, top, wide, tall);
        });
    drawTabs(true);
    ink.save();
    ink.clip(outline);
    ink.drawImage(picture, start, 0, half, height);
    ink.restore();
    drawTabs(false);
    return canvas;
}

let isPrinterReady = false;

/**
 * Prints the page of the pad once while nothing moves. The first print of a visit loads what every later one uses,
 * and a turn would otherwise wait for it.
 * @param stage - What holds the book.
 * @returns Calls it off.
 */
export function warmPrint(stage: HTMLElement): () => void {
    if (isPrinterReady || prefersReducedMotion()) return () => {};
    const timer = window.setTimeout(() => {
        // A pad turned to its bare back has no page to print.
        stage.querySelectorAll<HTMLElement>('#pad-live').forEach((page) => {
            isPrinterReady = true;
            const copy = page.cloneNode(true) as HTMLElement;
            // Nothing in the copy is to be found by name, or by its words.
            [copy, ...copy.querySelectorAll('[id], [data-test]')].forEach((element) => {
                element.removeAttribute('id');
                element.removeAttribute('data-test');
            });
            const words = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
            while (words.nextNode()) words.currentNode.nodeValue = '\u00a0'.repeat(words.currentNode.nodeValue!.length);
            const book = { shell: page.parentElement!, half: page.offsetWidth, height: page.offsetHeight };
            // A print that fails here fails again, and is handled, when a page turns.
            void Promise.allSettled([inStudio(book, copy)]);
        });
    }, 600);
    return () => window.clearTimeout(timer);
}
