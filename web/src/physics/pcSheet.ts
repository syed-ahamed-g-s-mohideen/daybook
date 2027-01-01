/* istanbul ignore file -- hands copies of the live pages to the flip library; the numbers are tested in utils/sheetTurn */

import { bundleLeaf, bundleSize, foldCorner, leafOrder, leafProgress, tabPlace } from '../utils/sheetTurn';
import { flushActiveTurnCleanup, registerTurnCleanup } from './motion';
import { drapeWritten } from './drape';
import { scrollCopies, takePage, takeRibbon } from './pageCopies';
import { PageFlip } from '@gullabs/flipbook-core';

/**
 * Width of the tabs that stick out of a page.
 */
const TAB_WIDTH = 34;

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
    for (const name of ['id', 'data-test', 'data-tab', 'data-tab-side', 'aria-current']) copy.removeAttribute(name);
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
    return {
        left: takePage(shell.querySelector<HTMLElement>('#pc-left')),
        right: takePage(shell.querySelector<HTMLElement>('#pc-right')),
        ribbon: ribbon && inertCopy(ribbon),
        tabs: [...shell.querySelectorAll<HTMLElement>('[data-tab-side]')].map((tab) => {
            const copy = inertCopy(tab);
            copy.dataset.copyOf = `${tab.dataset.tabSide}-${tab.dataset.tab}`;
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
 * Makes an element with a class and, if given, a place.
 * @param className - Classes of the element.
 * @param style - Styles to set on it.
 * @returns The element.
 */
function box(className: string, style: Partial<CSSStyleDeclaration> = {}): HTMLDivElement {
    const element = document.createElement('div');
    element.className = className;
    Object.assign(element.style, style);
    return element;
}

/**
 * Makes one page of the spread as a picture that stays still.
 * @param html - Content of the page.
 * @param side - Which side of the spine it lies on.
 * @param width - Width of the page.
 * @returns The page.
 */
function pageCopy(html: string, side: 'left' | 'right', width: number): HTMLDivElement {
    const corners = side === 'left' ? 'rounded-l-lg' : 'rounded-r-lg';
    const page = box(`sheet-page paper-sheet-${side} ${corners} flex flex-col overflow-hidden p-5 xl:p-6`, {
        width: `${width}px`,
    });
    page.innerHTML = html;
    page.appendChild(box(`page-bend page-bend-${side}`));
    return page;
}

/**
 * One leaf of the turning bundle: a small book of its own that the library folds, and the tabs that go with it.
 */
type Leaf = {
    host: HTMLDivElement;
    flip: PageFlip;
    tabs: { front: HTMLDivElement; back: HTMLDivElement };
    isHeld: boolean; // Whether the library has the corner in hand.
};

/**
 * Wraps a page for the library, which takes over the place and shape of what it is given.
 * @param page - The page, or nothing for an empty place.
 * @returns What the library gets.
 */
function libraryPage(page?: HTMLElement): HTMLDivElement {
    const holder = box(page ? 'flip-leaf' : 'flip-leaf flip-blank');
    if (page) holder.appendChild(page);
    return holder;
}

/**
 * What lies in the four places of a leaf's book: the page it leaves, what is printed on its two sides and the page it
 * uncovers. An empty place shows what the other leaves have there.
 */
type Faces = { still?: HTMLElement; front?: HTMLElement; back: HTMLElement; under?: HTMLElement };

/**
 * Makes one leaf.
 * @param opts - The leaf.
 * @param opts.layer - Where it is drawn.
 * @param opts.faces - What is printed where.
 * @param opts.frontTabs - Tabs on the front.
 * @param opts.backTabs - Tabs on the back.
 * @param opts.half - Page width.
 * @param opts.height - Page height.
 * @param opts.forward - Whether it goes on in the book.
 * @returns The leaf, lying where it starts.
 */
function makeLeaf(opts: {
    layer: HTMLElement;
    faces: Faces;
    frontTabs: HTMLElement[];
    backTabs: HTMLElement[];
    half: number;
    height: number;
    forward: boolean;
}): Leaf {
    const { layer, faces, frontTabs, backTabs, half, height, forward } = opts;
    const { still, front, back, under } = faces;
    const host = box('flip-host');
    layer.appendChild(host);
    const flip = new PageFlip(host, {
        width: half,
        height,
        usePortrait: false,
        autoSize: false,
        initialPage: forward ? 0 : 2,
        drawShadow: Boolean(still), // The shadow of the bundle is cast once.
        maxShadowOpacity: 0.45,
        pointerInput: [],
        foldCornerOnHover: false,
        flipOnClick: 'never',
        respectReducedMotion: false,
    });
    const places = forward ? [still, front, back, under] : [under, back, front, still];
    flip.loadFromHTML(places.map(libraryPage));

    const [frontColumn, backColumn] = [frontTabs, backTabs].map((tabs, index) => {
        const column = box('diary-tabs-col', { left: '0px' });
        column.append(...tabs);
        const holder = box(`sheet-tab sheet-face-${index ? 'back' : 'front'}`);
        holder.appendChild(column);
        layer.appendChild(holder);
        return holder;
    });

    return { host, flip, tabs: { front: frontColumn, back: backColumn }, isHeld: false };
}

/**
 * Builds the sheet that turns from one spread to the next, with everything it covers on the way.
 * @param opts - The turn.
 * @param opts.turnLayer - Layer to draw in.
 * @param opts.shellEl - The paper of the book.
 * @param opts.before - Spread before.
 * @param opts.after - Spread after.
 * @param opts.from - Position of the spread before.
 * @param opts.to - Position of the spread after.
 * @param opts.starts - First spread of each chapter.
 * @returns The sheet, lying where it started.
 */
export function createPcSheet(opts: {
    turnLayer: HTMLElement;
    shellEl: HTMLElement;
    before: Spread;
    after: Spread;
    from: number;
    to: number;
    starts: number[];
}): PcSheet {
    const { turnLayer, shellEl, before, after, from, to, starts } = opts;
    const forward = to > from;
    flushActiveTurnCleanup();
    const { width, height } = shellEl.getBoundingClientRect();
    turnLayer.innerHTML = '';
    shellEl.classList.add('is-turning');

    const half = width / 2;
    const [near, far] = forward ? (['right', 'left'] as const) : (['left', 'right'] as const);
    // Pulling a tab that is far away takes the pages in between with it, up to a few.
    const leaves = bundleSize(from, to);
    /**
     * The tab of a chapter where a spread shows it on one side.
     * @param spread - The spread.
     * @param side - Which side.
     * @param chapter - Chapter.
     * @returns The tab, or nothing.
     */
    const shownTab = (spread: Spread, side: string, chapter: number) =>
        spread.tabs.find(
            (tab) => tab.dataset.copyOf === `${side}-${chapter}` && !tab.classList.contains('is-hidden-slot'),
        );
    // A tab goes over with its leaf when it leaves one side and arrives on the other.
    const moving = starts
        .map((_, chapter) => chapter)
        .filter((chapter) => shownTab(before, near, chapter) && shownTab(after, far, chapter));
    /**
     * Tabs that one leaf carries.
     * @param spread - The spread.
     * @param side - Which side.
     * @param leaf - Leaf, counted from the top.
     * @returns Its tabs.
     */
    const tabsOf = (spread: Spread, side: string, leaf: number) =>
        moving
            .filter((chapter) => bundleLeaf(starts[chapter], from, to) === leaf)
            .map((chapter) => shownTab(spread, side, chapter)!);

    /**
     * Makes a picture of paper with nothing on it.
     * @returns The page.
     */
    const blank = () => box('sheet-page paper-sheet-single', { width: `${half}px` });

    const spine = box('center-spine-line');
    turnLayer.append(spine);
    const moveRibbon = takeRibbon(turnLayer, before.ribbon, after.ribbon);
    // Only the outer sides of a bundle are read. The paper in between shows no more than its edge.
    const bundle = Array.from({ length: leaves }, (_, leaf) => {
        const isTop = leaf === 0;
        return makeLeaf({
            layer: turnLayer,
            faces: {
                // The pages that stay put belong to the top leaf, so that no other leaf covers a fold with them.
                still: isTop ? pageCopy(before[far], far, half) : undefined,
                front: isTop ? pageCopy(before[near], near, half) : undefined,
                back: leaf === leaves - 1 ? pageCopy(after[far], far, half) : blank(),
                under: isTop ? pageCopy(after[near], near, half) : undefined,
            },
            frontTabs: tabsOf(before, near, leaf),
            backTabs: tabsOf(after, far, leaf),
            half,
            height,
            forward,
        });
    });
    scrollCopies(turnLayer);

    // What the live book already shows on the far side is not there until the sheet has arrived.
    const hidden = [
        ...shellEl.querySelectorAll<HTMLElement>(':scope > .silk-ribbon-fabric'),
        ...moving.flatMap((index) => [
            ...shellEl.querySelectorAll<HTMLElement>(`[data-tab-side="${far}"][data-tab="${index}"]`),
        ]),
    ];
    hidden.forEach((element) => {
        element.style.visibility = 'hidden';
    });

    let stacked = ''; // Which leaf was drawn over which.

    /**
     * Draws the turn at a point.
     * @param progress - 0 to 1.
     */
    const turnTo = (progress: number) => {
        const turned = Math.max(0, Math.min(1, progress));
        // Whichever leaf is nearest is drawn last.
        const order = bundle.map((_, index) => index);
        order.sort((a, b) => leafOrder(turned, a, leaves) - leafOrder(turned, b, leaves));
        if (order.join() !== stacked) {
            stacked = order.join();
            order.forEach((index) => turnLayer.appendChild(bundle[index].host));
        }
        bundle.forEach((leaf, index) => {
            const own = leafProgress(turned, index, leaves);
            if (!leaf.isHeld) {
                leaf.flip.startUserTouch(foldCorner(0, forward, width, height));
                leaf.isHeld = true;
            }
            leaf.flip.userMove(foldCorner(own, forward, width, height), false);
            const place = tabPlace(own, forward, width, TAB_WIDTH);
            for (const face of ['front', 'back'] as const) {
                const holder = leaf.tabs[face];
                holder.style.visibility = face === place.face ? '' : 'hidden';
                holder.style.transform = `translate3d(${place.left.toFixed(1)}px, 0, 0)`;
                holder.style.opacity = String(place.opacity);
            }
        });
        moveRibbon(turned);
    };
    turnTo(0);

    const cleanup = registerTurnCleanup(() => {
        bundle.forEach((leaf) => leaf.flip.destroy());
        turnLayer.innerHTML = '';
        shellEl.classList.remove('is-turning');
        hidden.forEach((element) => {
            element.style.visibility = '';
        });
    });

    return { turnTo, cleanup };
}
