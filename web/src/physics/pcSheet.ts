/* istanbul ignore file -- builds the turning sheet out of live DOM; its numbers are tested in utils/sheetTurn */

import type { ChapterMeta } from './types';
import { pcHalfPageStackShadow } from '../foldGeometry';
import { freeEdge, leafProgress, type Motion, shadeAt, stepSpring, stripAngles, willTurn } from '../utils/sheetTurn';
import { flushActiveTurnCleanup, prefersReducedMotion, registerTurnCleanup } from './motion';
import { scrollCopies, takePage } from './pageCopies';

/**
 * Number of strips the sheet bends at. More bends more smoothly and costs more to build.
 */
const STRIPS = 8;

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
 * One leaf of the turning bundle, built as a chain of strips that hinge on each other.
 */
type Leaf = {
    strips: HTMLDivElement[];
    shades: { start: HTMLDivElement; end: HTMLDivElement }[][];
};

/**
 * Makes one leaf with what is printed on both of its sides.
 * @param opts - The printed pages, the tabs for its edge, its size and the side it starts on.
 * @returns The strips to swing and the shades on them.
 */
function makeLeaf(opts: {
    front: HTMLElement;
    back: HTMLElement;
    frontTabs: HTMLElement[];
    backTabs: HTMLElement[];
    half: number;
    height: number;
    forward: boolean;
    later: (() => void)[];
}): Leaf {
    const { front, back, frontTabs, backTabs, half, height, forward, later } = opts;
    const stripWidth = half / STRIPS;
    const strips: HTMLDivElement[] = [];
    const shades: Leaf['shades'] = [];

    for (let index = 0; index < STRIPS; index++) {
        const strip = box(`sheet-strip sheet-strip-${forward ? 'right' : 'left'}`, {
            width: `${stripWidth}px`,
            height: `${height}px`,
        });
        strip.style[forward ? 'left' : 'right'] = `${index === 0 ? half : stripWidth}px`;
        // The front is read from the spine outwards, the back from the free edge inwards.
        const fromSpine = index * stripWidth;
        const toEdge = half - (index + 1) * stripWidth;
        shades.push(
            [
                { page: front, offset: forward ? fromSpine : toEdge, side: 'front' },
                { page: back, offset: forward ? toEdge : fromSpine, side: 'back' },
            ].map(({ page, offset, side }) => {
                const face = box(`sheet-face sheet-face-${side}`);
                const start = box('sheet-shade sheet-shade-start');
                const end = box('sheet-shade sheet-shade-end');
                face.append(start, end);
                const print = () => {
                    const slice = page.cloneNode(true) as HTMLElement;
                    slice.style.left = `${-offset}px`;
                    face.prepend(slice);
                };
                // A back is out of sight when the turn starts, so it is painted in the next frame.
                if (side === 'front') print();
                else later.push(print);
                strip.appendChild(face);
                return { start, end };
            }),
        );
        strips[index - 1]?.appendChild(strip);
        strips.push(strip);
    }

    // The tab of a page sticks out of its free edge and goes over with it.
    for (const [face, tabs, left] of [
        ['front', frontTabs, forward ? `${stripWidth}px` : '-34px'],
        ['back', backTabs, forward ? '-34px' : `${stripWidth}px`],
    ] as const) {
        const column = box('diary-tabs-col', { left });
        column.append(...tabs);
        const holder = box(`sheet-tab sheet-face-${face}`);
        holder.appendChild(column);
        strips[STRIPS - 1].appendChild(holder);
    }

    return { strips, shades };
}

/**
 * Swings a leaf to a point of its turn.
 * @param leaf - The leaf.
 * @param progress - 0 where it starts, 1 where it lands.
 * @param forward - Which way it goes.
 * @param depth - How far in front of the paper it lies, so that two flat leaves do not fight over a pixel.
 * @returns Angle of each of its strips.
 */
function swingLeaf(leaf: Leaf, progress: number, forward: boolean, depth: number): number[] {
    const angles = stripAngles(progress, STRIPS);
    const turn = forward ? -1 : 1;
    angles.forEach((angle, index) => {
        const previous = index === 0 ? 0 : angles[index - 1];
        const lift = index === 0 ? `translateZ(${depth.toFixed(2)}px) ` : '';
        leaf.strips[index].style.transform = `${lift}rotateY(${(turn * (angle - previous)).toFixed(3)}deg)`;
        const startShade = shadeAt(index === 0 ? angle : (previous + angle) / 2).toFixed(3);
        const endShade = shadeAt(index === STRIPS - 1 ? angle : (angle + angles[index + 1]) / 2).toFixed(3);
        const [front, back] = leaf.shades[index];
        // A strip that reaches to the left has its spine side on the right.
        const [leftShade, rightShade] = forward ? [startShade, endShade] : [endShade, startShade];
        front.start.style.opacity = leftShade;
        front.end.style.opacity = rightShade;
        // Seen from behind, left and right change places.
        back.start.style.opacity = rightShade;
        back.end.style.opacity = leftShade;
    });
    return angles;
}

/**
 * Builds the sheet that turns from one spread to the next, with everything it covers on the way.
 * @param opts - The layer to draw in, the spreads before and after, and which way the sheet goes.
 * @returns The sheet, lying where it started.
 */
export function createPcSheet(opts: {
    turnLayer: HTMLElement;
    shellEl: HTMLElement;
    before: Spread;
    after: Spread;
    forward: boolean;
    fromIdx: number;
    toIdx: number;
    chapters: ChapterMeta[];
}): PcSheet {
    const { turnLayer, shellEl, before, after, forward, fromIdx, toIdx, chapters } = opts;
    flushActiveTurnCleanup();
    const { width, height } = shellEl.getBoundingClientRect();
    turnLayer.innerHTML = '';
    shellEl.classList.add('is-turning');

    const half = width / 2;
    const stripWidth = half / STRIPS;
    const [near, far] = forward ? (['right', 'left'] as const) : (['left', 'right'] as const);
    const lowest = Math.min(fromIdx, toIdx);
    const highest = Math.max(fromIdx, toIdx);
    const moving = chapters.map((_, index) => index).filter((index) => index >= lowest && index < highest);
    // Pulling a tab that is several chapters away takes every page in between with it.
    const leaves = Math.max(1, moving.length);
    const onTopFirst = forward ? moving : [...moving].reverse();

    // The page on the other side of the spine stays as it was until the sheet has landed on it.
    const still = pageCopy(before[far], far, half);
    still.style.left = far === 'left' ? '0px' : `${half}px`;
    still.style.boxShadow = pcHalfPageStackShadow(far, fromIdx, chapters.length);

    const castNear = box('sheet-cast-area', { left: near === 'right' ? `${half}px` : '0px', width: `${half}px` });
    const castFar = box('sheet-cast-area', { left: far === 'right' ? `${half}px` : '0px', width: `${half}px` });
    const nearShadow = box(`sheet-cast sheet-cast-${near}`);
    const farShadow = box(`sheet-cast sheet-cast-${far}`);
    castNear.appendChild(nearShadow);
    castFar.appendChild(farShadow);

    // Only the outer sides of a bundle are read. The paper in between shows no more than its edge.
    const blank = box('sheet-page paper-sheet-single', { width: `${half}px` });
    const scene = box('sheet-scene');
    const later: (() => void)[] = [];
    const tabsOf = (spread: Spread, side: string, index: number | undefined) =>
        spread.tabs.filter((tab) => tab.dataset.copyOf === `${side}-${index}`);
    const bundle = Array.from({ length: leaves }, (_, leaf) =>
        makeLeaf({
            front: leaf === 0 ? pageCopy(before[near], near, half) : blank,
            back: leaf === leaves - 1 ? pageCopy(after[far], far, half) : blank,
            frontTabs: tabsOf(before, near, onTopFirst[leaf]),
            backTabs: tabsOf(after, far, onTopFirst[leaf]),
            half,
            height,
            forward,
            later,
        }),
    );
    scene.append(...bundle.map((leaf) => leaf.strips[0]));

    const spine = box('center-spine-line');
    turnLayer.append(still, castFar, castNear, spine);
    if (before.ribbon) turnLayer.appendChild(before.ribbon);
    turnLayer.appendChild(scene);
    scrollCopies(turnLayer);
    requestAnimationFrame(() => {
        if (!scene.isConnected) return;
        later.forEach((print) => print());
        scrollCopies(scene);
    });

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

    const turnTo = (progress: number) => {
        const turned = Math.max(0, Math.min(1, progress));
        const edges = bundle.map((leaf, index) => {
            // The leaf on top lies nearest to the reader before the turn and farthest after it.
            const depth = 0.6 * ((leaves - index) * (1 - turned) + (index + 1) * turned);
            const angles = swingLeaf(leaf, leafProgress(turned, index, leaves), forward, depth);
            return freeEdge(angles, stripWidth);
        });
        const turn = forward ? -1 : 1;
        const lift = Math.sin(Math.PI * turned).toFixed(3);
        const nearEdge = Math.max(...edges);
        const farEdge = Math.min(...edges);
        nearShadow.style.transform = `translate3d(${(turn * -Math.max(0, nearEdge)).toFixed(1)}px, 0, 0)`;
        nearShadow.style.opacity = nearEdge > 0 ? lift : '0';
        farShadow.style.transform = `translate3d(${(turn * -Math.min(0, farEdge)).toFixed(1)}px, 0, 0)`;
        farShadow.style.opacity = farEdge < 0 ? lift : '0';
    };
    turnTo(0);

    const cleanup = registerTurnCleanup(() => {
        turnLayer.innerHTML = '';
        shellEl.classList.remove('is-turning');
        hidden.forEach((element) => {
            element.style.visibility = '';
        });
    });

    return { turnTo, cleanup };
}

/**
 * Turns a sheet on its spring until it gets where it is going.
 * @param sheet - The sheet to turn.
 * @param opts - Where it starts and goes, how stiff the spring is, the guard of this turn and what comes after.
 */
export function springSheet(
    sheet: PcSheet,
    opts: { from: Motion; to: number; stiffness: number; checkToken: () => boolean; onDone: () => void },
): void {
    const { to, stiffness, checkToken, onDone } = opts;
    if (prefersReducedMotion()) {
        onDone();
        return;
    }
    let motion = opts.from;
    let last = performance.now();
    const tick = (now: number) => {
        if (!checkToken()) return;
        motion = stepSpring(motion, to, stiffness, Math.max(0, Math.min(0.05, (now - last) / 1000)));
        last = now;
        const arrived = Math.abs(motion.position - to) < 0.004;
        sheet.turnTo(arrived ? to : motion.position);
        if (!arrived) requestAnimationFrame(tick);
        else
            requestAnimationFrame(() => {
                if (checkToken()) onDone();
            });
    };
    sheet.turnTo(motion.position);
    requestAnimationFrame(tick);
}

/**
 * Lets a sheet follow a pointer and settle when it is let go.
 * @param sheet - The sheet that is held.
 * @param checkToken - Guard of this turn.
 * @returns What moves the sheet and what lets it go. Letting go reports whether the page turns.
 */
export function holdSheet(sheet: PcSheet, checkToken: () => boolean) {
    let motion: Motion = { position: 0, velocity: 0 };
    let target = 0;
    let frame = 0;
    let last = 0;

    const follow = (now: number) => {
        frame = 0;
        if (!checkToken()) return;
        motion = stepSpring(motion, target, 34, Math.max(0, Math.min(0.05, (now - last) / 1000)));
        last = now;
        sheet.turnTo(motion.position);
        if (Math.abs(motion.position - target) > 0.001) frame = requestAnimationFrame(follow);
    };

    return {
        move: (progress: number) => {
            target = Math.max(0, Math.min(1, progress));
            if (!frame) {
                last = performance.now();
                frame = requestAnimationFrame(follow);
            }
        },
        release: (onSettle: (turns: boolean) => () => void) => {
            cancelAnimationFrame(frame);
            frame = 0;
            const turns = willTurn(motion);
            const settle = onSettle(turns);
            springSheet(sheet, {
                from: motion,
                to: turns ? 1 : 0,
                stiffness: 13,
                checkToken,
                onDone: settle,
            });
        },
    };
}
