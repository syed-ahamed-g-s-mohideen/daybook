/* istanbul ignore file -- hands the live pages to the 3D leaves; the shape of the paper is tested in utils/sheetTurn */

import { bundleLeaf, bundleSize, leafProgress } from '../utils/sheetTurn';
import { flushActiveTurnCleanup, prefersReducedMotion, registerTurnCleanup } from './motion';
import { drapeWritten } from './drape';
import { scrollCopies, takePage, takeRibbon } from './pageCopies';
import { type Book, blankFace, pageCopy, printFace, printPage, printTab } from './faceShot';
import { openLeafScene, type Faces, type Scene } from './leafScene';

/**
 * Width of the tabs that stick out of a page.
 */
const TAB_WIDTH = 34;

/**
 * Length of the part tabs that hang below a page.
 */
const FOOT = 28;

/**
 * The open spread as it looks at one moment.
 */
export type Spread = {
    left: string;
    right: string;
    ribbon: HTMLElement | null;
    tabs: HTMLElement[];
};

/**
 * A sheet between two spreads that can be turned to any point.
 */
export type PcSheet = {
    /**
     * Settles once the sheet can be seen to move.
     */
    ready: Promise<void>;
    turnTo: (progress: number) => void;
    cleanup: () => void;
};

/**
 * Copies an element without what tests and drag handlers look for.
 * @param element - The element to copy.
 * @returns The copy.
 */
function inertCopy(element: HTMLElement): HTMLElement {
    const copy = element.cloneNode(true) as HTMLElement;
    const names = [
        'id',
        'data-test',
        'data-tab',
        'data-tab-side',
        'data-leaf',
        'data-side',
        'data-start',
        'aria-current',
    ];
    for (const name of names) copy.removeAttribute(name);
    return copy;
}

/**
 * Copies the pages, the ribbon and the tabs of the open book.
 * @param shell - What holds them.
 * @returns The copies, to build a sheet from.
 */
export function takeSpread(shell: HTMLElement): Spread {
    // The pages have just been written, and are copied before anything else has seen to them.
    drapeWritten();
    const ribbon = shell.querySelector<HTMLElement>(':scope > .silk-ribbon-fabric');
    const book = shell.getBoundingClientRect();
    const spine = book.left + book.width / 2;
    return {
        left: takePage(shell.querySelector<HTMLElement>('#pc-left')),
        right: takePage(shell.querySelector<HTMLElement>('#pc-right')),
        ribbon: ribbon && inertCopy(ribbon),
        tabs: [...shell.querySelectorAll<HTMLElement>(':scope > nav > [data-leaf]')].map((tab) => {
            const copy = inertCopy(tab);
            // Where the tab will rest: a tab that has just changed sides may still be sliding out.
            const { transition } = tab.style;
            tab.style.transition = 'none';
            const box = tab.getBoundingClientRect();
            tab.style.transition = transition;
            const from = tab.dataset.side === 'right' ? box.left - spine : spine - box.right;
            copy.dataset.copyOf = `${tab.dataset.side}:${tab.dataset.leaf}`;
            copy.dataset.start = tab.dataset.start;
            copy.dataset.at = [from, box.top - book.top, box.width, box.height].map((n) => n.toFixed(1)).join();
            return copy;
        }),
    };
}

/**
 * Markup of the tab column of one side, without what tests and drag handlers look for.
 * @param shell - What holds the tabs.
 * @param side - Which side.
 * @returns The markup.
 */
export function copyTabs(shell: HTMLElement, side: 'left' | 'right'): string {
    const column = shell.querySelector<HTMLElement>(`.diary-tabs-col-${side}`)!;
    const copy = inertCopy(column);
    copy.querySelectorAll<HTMLElement>('[data-tab]').forEach((tab) => tab.replaceWith(inertCopy(tab)));
    return copy.outerHTML;
}

/**
 * Builds the sheet that turns from one spread to the next, with everything it covers on the way.
 * @param opts - The turn.
 * @param opts.turnLayer - Layer to draw in.
 * @param opts.shellEl - The paper of the book.
 * @param opts.before - Spread before.
 * @param opts.after - Spread after.
 * @param opts.between - Spreads passed over, in the order they are passed.
 * @param opts.from - Position of the spread before.
 * @param opts.to - Position of the spread after.
 * @returns The sheet, lying where it started.
 */
export function createPcSheet(opts: {
    turnLayer: HTMLElement;
    shellEl: HTMLElement;
    before: Spread;
    after: Spread;
    between?: Spread[];
    from: number;
    to: number;
}): PcSheet {
    const { turnLayer, shellEl, before, after, between = [], from, to } = opts;
    const forward = to > from;
    flushActiveTurnCleanup();
    const { width, height } = shellEl.getBoundingClientRect();
    turnLayer.innerHTML = '';
    shellEl.classList.add('is-turning');

    const half = width / 2;
    const [near, far] = forward ? (['right', 'left'] as const) : (['left', 'right'] as const);
    // Pulling a tab that is far away takes the pages in between with it, up to as many as are at hand.
    const leaves = Math.min(bundleSize(from, to), between.length + 1);
    const passed = [before, ...between.slice(0, leaves - 1), after];
    /**
     * A tab where a spread shows it on one side.
     * @param spread - The spread.
     * @param side - Which side.
     * @param id - Which tab.
     * @returns The tab, or nothing.
     */
    const shownTab = (spread: Spread, side: string, id: string) =>
        spread.tabs.find((tab) => tab.dataset.copyOf === `${side}:${id}` && !tab.classList.contains('is-hidden-slot'));
    // A tab goes over with its leaf when it leaves one side and arrives on the other.
    const moving = before.tabs
        .map((tab) => tab.dataset.copyOf!.split(':'))
        .filter(([side, id]) => side === near && shownTab(before, near, id) && shownTab(after, far, id))
        .map(([, id]) => id);
    /**
     * Tabs that one leaf carries.
     * @param spread - The spread.
     * @param side - Which side.
     * @param leaf - Leaf, counted from the top.
     * @returns Its tabs.
     */
    const tabsOf = (spread: Spread, side: string, leaf: number) =>
        moving
            .filter((id) => {
                const start = Number(shownTab(before, near, id)!.dataset.start);
                return Math.min(leaves - 1, bundleLeaf(start, from, to)) === leaf;
            })
            .map((id) => shownTab(spread, side, id)!);

    const spine = document.createElement('div');
    spine.className = 'center-spine-line';
    // The pages that stay put, and the page that is about to lift until its print is ready.
    const still = pageCopy(before[far], far, half);
    const under = pageCopy(after[near], near, half);
    const lifting = pageCopy(before[near], near, half);
    // A page lies on its own side of the spine.
    (near === 'right' ? [under, lifting] : [still]).forEach((page) => {
        page.style.left = `${half}px`;
    });
    turnLayer.append(still, under, lifting, spine);
    const moveRibbon = takeRibbon(turnLayer, before.ribbon, after.ribbon);
    scrollCopies(turnLayer);

    // What the live book already shows on the far side is not there until the sheet has arrived.
    const hidden = [
        ...shellEl.querySelectorAll<HTMLElement>(':scope > .silk-ribbon-fabric'),
        ...moving.flatMap((id) => [
            ...shellEl.querySelectorAll<HTMLElement>(`[data-side="${far}"][data-leaf="${id}"]`),
        ]),
    ];
    hidden.forEach((element) => {
        element.style.visibility = 'hidden';
    });

    const book: Book = { shell: shellEl, half, height, length: half + TAB_WIDTH, foot: FOOT };
    let scene: Scene | null = null;
    let at = 0;
    let closed = false;

    /**
     * Draws the turn at a point.
     * @param progress - 0 to 1.
     */
    const turnTo = (progress: number) => {
        at = Math.max(0, Math.min(1, progress));
        scene?.draw(
            Array.from({ length: leaves }, (_, leaf) => leafProgress(at, leaf, leaves)),
            at,
        );
        moveRibbon(at);
    };

    // Only the face that is seen first is waited for. The others follow one at a time, in the order they show.
    const [top, ...rest] = Array.from({ length: leaves }, (_, leaf) => [
        { leaf, of: 'front' as const, side: near, page: passed[leaf][near], tabs: tabsOf(before, near, leaf) },
        { leaf, of: 'back' as const, side: far, page: passed[leaf + 1][far], tabs: tabsOf(after, far, leaf) },
    ]).flat();

    /**
     * Prints the remaining faces onto their leaves.
     * @returns Settles when all are on, or the turn is over.
     */
    const printRest = async () => {
        for (const job of rest) {
            if (closed) return;
            const face = await printFace(book, job);
            if (closed) return;
            scene!.reprint(job.leaf, face, job.of);
            turnTo(at);
        }
    };

    const ready = printFace(book, top).then(
        (front) => {
            if (closed) return;
            const [unread, blank] = [blankFace(book, near), blankFace(book, far)];
            scene = openLeafScene({
                layer: turnLayer,
                half,
                height,
                forward,
                length: book.length,
                foot: FOOT,
                // The chapters whose tabs are in the air, written on the canvas.
                tabs: moving
                    .filter((id) => id.startsWith('tab-'))
                    .map((id) => shownTab(before, near, id)!.textContent!.trim()),
                faces: Array.from({ length: leaves }, (_, leaf): Faces => ({
                    front: leaf ? unread : front,
                    back: blank,
                })),
            });
            if (!scene) return;
            turnTo(at);
            lifting.remove();
            void printRest();
        },
        () => {},
    );

    const cleanup = registerTurnCleanup(() => {
        closed = true;
        scene?.close();
        turnLayer.innerHTML = '';
        shellEl.classList.remove('is-turning');
        hidden.forEach((element) => {
            element.style.visibility = '';
        });
    });

    return { ready, turnTo, cleanup };
}

/**
 * Copies the spreads that a far turn passes over, opening each for a moment. The screen is not drawn in between.
 * @param shell - What holds the book.
 * @param from - Position of the spread before.
 * @param to - Position of the spread after.
 * @param show - Opens a spread.
 * @returns The spreads passed, in the order they are passed.
 */
export function takeBetween(shell: HTMLElement, from: number, to: number, show: (index: number) => void): Spread[] {
    const leaves = bundleSize(from, to);
    return Array.from({ length: leaves - 1 }, (_, passed) => {
        show(Math.round(from + ((to - from) * (passed + 1)) / leaves));
        return takeSpread(shell);
    });
}

let warming = 0;

/**
 * Prints the open pages before they are needed, so that the next turn starts at once.
 * @param shell - What holds the book.
 */
export function printAhead(shell: HTMLElement): void {
    window.clearTimeout(warming);
    warming = window.setTimeout(() => {
        // A turn that is not animated draws no sheet, and needs no print.
        if (prefersReducedMotion() || !shell.isConnected || shell.classList.contains('is-turning')) return;
        const { width, height } = shell.getBoundingClientRect();
        const book: Book = { shell, half: width / 2, height, length: width / 2 + TAB_WIDTH, foot: FOOT };
        const spread = takeSpread(shell);
        void (async () => {
            await printPage(book, 'right', spread.right);
            await printPage(book, 'left', spread.left);
            for (const tab of spread.tabs) {
                if (tab.classList.contains('is-hidden-slot')) continue;
                await printTab(book, tab.dataset.copyOf!.startsWith('left') ? 'left' : 'right', tab);
            }
        })();
    }, 250);
}
