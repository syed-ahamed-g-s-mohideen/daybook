/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { ChapterMeta } from './types';
import { animateScalar, flushActiveTurnCleanup, prefersReducedMotion, registerTurnCleanup } from './motion';
import { padPageCls } from './padRoll';
import { rollPadPage } from './padCoverClose';
import { scrollCopies, stripSnapshotIds } from './pageCopies';

/**
 * Keeps the book in the middle of the desk and shades it while its cover swings. A shut book is
 * half as wide as an open one, so it slides along as the cover goes over.
 * @param wrap - What holds the closed book.
 * @param isFront - Front or back cover.
 * @param absDeg - Opening angle.
 */
function poseCover(wrap: HTMLElement, isFront: boolean, absDeg: number): void {
    const u = Math.max(0, Math.min(1, absDeg / 180));
    const shut = 1 - u * u * (3 - 2 * u);
    wrap.style.transform = `translateX(${((isFront ? -50 : 50) * shut).toFixed(3)}%)`;
    // Set only on what is shaded: a value handed down from the wrapper would restyle the whole book on every frame.
    const shade = Math.sin(u * Math.PI).toFixed(3);
    wrap.querySelectorAll<HTMLElement>('.closed-face-front, .closed-face-back-shell, .closed-under-shell').forEach(
        (shaded) => shaded.style.setProperty('--cover-turn', shade),
    );
}

// Angles a rehearsal stops at: either side of edge-on, where other faces come into sight, and in between.
const REHEARSED = [5, 20, 45, 70, 85, 89, 91, 95, 110, 135, 160, 179];

// What means somebody is using the page, and the rehearsal is in the way.
const INPUTS = ['pointerdown', 'keydown', 'click'];

let isRehearsed = false;

/**
 * Makes the copy of a shut book that a rehearsal opens. It holds only what a swing brings into sight, and nothing
 * in it is to be found by name, read out or pressed.
 * @param book - The shut book.
 * @returns The copy, lying where the book lies.
 */
function understudy(book: HTMLElement): HTMLElement {
    const copy = book.cloneNode(true) as HTMLElement;
    copy.classList.add('closed-book-rehearsal');
    copy.inert = true;
    copy.setAttribute('aria-hidden', 'true');
    // The front and the ribbon are in sight already.
    copy.querySelector('.closed-face-front')!.replaceChildren();
    copy.querySelectorAll('.closed-ribbon, #pc-closed-spine-ribbon').forEach((element) => element.remove());
    for (const name of ['data-test', 'aria-label', 'title']) {
        copy.querySelectorAll(`[${name}]`).forEach((element) => element.removeAttribute(name));
    }
    const words = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    while (words.nextNode()) words.currentNode.nodeValue = '\u00a0'.repeat(words.currentNode.nodeValue!.length);
    const { left, top, width } = book.getBoundingClientRect();
    Object.assign(copy.style, { left: `${left}px`, top: `${top}px`, width: `${width}px` });
    return copy;
}

/**
 * Opens a copy of the shut book, all but unseen, while nothing moves. The graphics process builds a drawing program
 * the first time it paints something new, and stops the swing while it does, so the copy has it paint first.
 * @param stage - What holds the book.
 * @returns Calls the rehearsal off.
 */
export function rehearseCover(stage: HTMLElement): () => void {
    if (isRehearsed || prefersReducedMotion()) return () => {};
    let copy: HTMLElement | undefined;
    let timer = 0;
    let frame = 0;
    /**
     * Takes the copy away.
     */
    const stop = () => {
        window.clearTimeout(timer);
        cancelAnimationFrame(frame);
        copy?.remove();
        INPUTS.forEach((type) => window.removeEventListener(type, stop, true));
    };
    /**
     * Opens the copy one stop further.
     * @param at - Which stop.
     */
    const step = (at: number) => {
        if (at === REHEARSED.length) {
            stop();
            return;
        }
        const board = copy!.querySelector<HTMLElement>('.closed-cover-flipper')!;
        const isFront = board.classList.contains('closed-cover-flipper-front');
        board.style.transform = `rotateY(${isFront ? -REHEARSED[at] : REHEARSED[at]}deg)`;
        // The book slides as it opens, and what slides is painted anew.
        poseCover(copy!.querySelector<HTMLElement>('.closed-book-wrap')!, isFront, REHEARSED[at]);
        // The next stop waits until this one is on the screen, however long the painting of it took.
        frame = requestAnimationFrame(() => {
            frame = requestAnimationFrame(() => {
                timer = window.setTimeout(() => step(at + 1), 60);
            });
        });
    };
    // After the book has settled on the desk.
    timer = window.setTimeout(() => {
        const book = stage.querySelector<HTMLElement>('.closed-book-stage');
        if (!book) return;
        isRehearsed = true;
        copy = understudy(book);
        book.after(copy);
        step(0);
    }, 700);
    INPUTS.forEach((type) => window.addEventListener(type, stop, true));
    return stop;
}

/**
 * Moves the ribbon with a swinging cover.
 * @param spRibbon - Inner spine ribbon element.
 * @param tailVis - Optional closed ribbon tail element.
 * @param tipEl - Optional hover tooltip badge.
 * @param isFront - Front or back cover.
 * @param isBm - Whether the ribbon marks it.
 * @param absDeg - Opening angle.
 */
export function syncPcCoverRibbon(
    spRibbon: HTMLElement | null,
    tailVis: HTMLElement | null,
    tipEl: HTMLElement | null,
    isFront: boolean,
    isBm: boolean,
    absDeg: number,
): void {
    if (tipEl) tipEl.style.opacity = absDeg > 6 ? '0' : '';
    if (!spRibbon) return;
    const wrap = spRibbon.closest<HTMLElement>('.closed-book-wrap');
    if (wrap) poseCover(wrap, isFront, absDeg);
    spRibbon.className = `${isBm ? 'spine-ribbon-laid' : 'spine-ribbon-pull'} silk-ribbon-fabric pointer-events-none`;
    if (isBm) {
        spRibbon.style.bottom = '-22px';
        const u = Math.max(0, Math.min(1, absDeg / 180));
        const s = u * u * (3 - 2 * u);
        const offsetPx = 34 * (1 - s);
        spRibbon.style.left = isFront ? `${offsetPx.toFixed(2)}px` : 'auto';
        spRibbon.style.right = isFront ? 'auto' : `${offsetPx.toFixed(2)}px`;
        if (absDeg <= 90) {
            spRibbon.style.top = 'calc(100% - 4px)';
            spRibbon.style.zIndex = '4';
            spRibbon.style.transform = 'none';
        } else {
            const centerShift = Math.max(0, (u - 0.5) / 0.5);
            const xPct = isFront ? -50 * centerShift : 50 * centerShift;
            spRibbon.style.top = '14px';
            spRibbon.style.zIndex = '22';
            spRibbon.style.transform = `translateX(${xPct.toFixed(2)}%)`;
        }
        spRibbon.style.opacity = '1';
        if (tailVis) tailVis.style.opacity = '0';
    } else {
        spRibbon.style.opacity = '0';
        if (tailVis) {
            const retract = Math.max(0, Math.min(1, absDeg / 65));
            tailVis.style.opacity = (1 - retract).toFixed(3);
            tailVis.style.bottom = `${(-22 + retract * 20).toFixed(1)}px`;
        }
    }
}

/**
 * Swings a cover open or shut.
 * @param opts - The swing.
 * @param opts.boardEl - The cover that swings.
 * @param opts.spRibbonEl - Ribbon on the spine.
 * @param opts.tailVisEl - End of the ribbon below the book.
 * @param opts.tipEl - Tip of the ribbon.
 * @param opts.isFront - Whether it is the front cover.
 * @param opts.opening - Whether it opens rather than closes.
 * @param opts.isBm - Whether the ribbon marks this chapter.
 * @param opts.startDeg - Angle to start at, where a drag left it.
 * @param opts.checkToken - Claim check.
 * @param opts.onDone - Runs when the cover has arrived.
 */
export function animatePcCoverSwing(opts: {
    boardEl: HTMLElement | null;
    spRibbonEl: HTMLElement | null;
    tailVisEl: HTMLElement | null;
    tipEl?: HTMLElement | null;
    isFront: boolean;
    opening: boolean;
    isBm: boolean;
    startDeg?: number;
    checkToken: () => boolean;
    onDone: () => void;
}): void {
    const { boardEl, spRibbonEl, tailVisEl, tipEl = null, isFront, opening, isBm, checkToken, onDone } = opts;
    if (!boardEl || prefersReducedMotion()) {
        onDone();
        return;
    }
    const openDeg = isFront ? -180 : 180;
    const fromDeg = opts.startDeg ?? (opening ? 0 : openDeg);
    const toDeg = opening ? openDeg : 0;
    const rem = Math.max(0.18, Math.abs(toDeg - fromDeg) / 180);
    animateScalar(
        fromDeg,
        toDeg,
        Math.round(720 * rem),
        checkToken,
        (deg) => {
            boardEl.style.transform = `rotateY(${deg.toFixed(2)}deg)`;
            syncPcCoverRibbon(spRibbonEl, tailVisEl, tipEl, isFront, isBm, Math.abs(deg));
        },
        onDone,
        onDone,
    );
}

/**
 * Swings the front cover of the pad.
 * @param opts - The swing.
 * @param opts.turnLayer - Layer that holds the moving cover.
 * @param opts.coverHtml - Markup of the cover.
 * @param opts.opening - Whether it opens rather than closes.
 * @param opts.pageHtml - Page that the cover comes down on.
 * @param opts.startProgress - How far along it starts.
 * @param opts.checkToken - Claim check.
 * @param opts.onDone - Runs when the cover has arrived.
 */
export function animatePadFrontCoverHinge(opts: {
    turnLayer: HTMLElement | null;
    coverHtml: string;
    opening: boolean;
    pageHtml?: string; // Page under the cover.
    startProgress?: number;
    checkToken: () => boolean;
    onDone: () => void;
}): void {
    const { turnLayer, coverHtml, opening, pageHtml, checkToken, onDone } = opts;
    flushActiveTurnCleanup();
    if (!turnLayer || prefersReducedMotion()) {
        onDone();
        return;
    }
    turnLayer.innerHTML = '';
    turnLayer.style.zIndex = '32';
    const spiralBar = turnLayer.closest('.book-cover')?.querySelector<HTMLElement>('.spiral-bar');
    if (spiralBar) spiralBar.style.zIndex = '36';

    const castShadow = document.createElement('div');
    castShadow.className = 'pad-cover-cast-shadow';
    const stageEl = document.createElement('div');
    stageEl.className = 'pad-cover-hinge-stage rounded-t-xl rounded-b-lg sm:rounded-t-2xl sm:rounded-b-xl';
    const boardEl = document.createElement('div');
    boardEl.className = 'pad-cover-hinge-board';
    boardEl.style.borderRadius = 'inherit';
    boardEl.innerHTML = `
        <div class="pad-cover-hinge-front">${stripSnapshotIds(coverHtml)}</div>
        <div class="pad-cover-hinge-back"></div>
        <div class="pad-cover-hinge-lip"></div>
    `;
    stageEl.appendChild(boardEl);
    if (pageHtml !== undefined) {
        const pageEl = document.createElement('div');
        pageEl.className = `curl-front-sheet paper-sheet-single flex flex-col overflow-hidden rounded-t-xl rounded-b-md sm:rounded-t-2xl ${padPageCls()}`;
        pageEl.innerHTML = pageHtml;
        turnLayer.appendChild(pageEl);
    }
    turnLayer.appendChild(castShadow);
    turnLayer.appendChild(stageEl);
    scrollCopies(turnLayer);

    const finishHinge = registerTurnCleanup(() => {
        turnLayer.innerHTML = '';
        turnLayer.style.zIndex = '';
        if (spiralBar) spiralBar.style.zIndex = '';
        onDone();
    });

    const fromP = opts.startProgress ?? (opening ? 0 : 1);
    const toP = opening ? 1 : 0;
    const rem = Math.max(0.2, Math.abs(toP - fromP));
    animateScalar(
        fromP,
        toP,
        Math.round(420 * rem),
        checkToken,
        (p) => {
            const clamped = Math.max(0, Math.min(1, p));
            const deg = clamped * 94;
            boardEl.style.transform = `rotateX(${deg.toFixed(2)}deg)`;
            boardEl.style.opacity = deg > 84 ? ((94 - deg) / 10).toFixed(3) : '1';
            castShadow.style.opacity = Math.max(0, (1 - clamped) * 0.85).toFixed(3);
        },
        finishHinge,
        finishHinge,
    );
}

/**
 * Opens the closed book.
 * @param opts - The opening.
 * @param opts.isPc - Whether the book is the two-page one.
 * @param opts.coverState - Which cover lies on top, or open.
 * @param opts.isBm - Whether it is bookmarked.
 * @param opts.resolvedIdx - Chapter to open at.
 * @param opts.lifted - Tabs of the pad that come down from the back cover.
 * @param opts.startDeg - Angle at which a drag left the cover.
 * @param opts.stageEl - The stage that holds the book.
 * @param opts.closedBoardEl - The closed cover of the two-page book.
 * @param opts.closedSpRibbonEl - Ribbon on its spine.
 * @param opts.closedTailVisEl - End of the ribbon below it.
 * @param opts.turnLayerEl - Layer for moving copies.
 * @param opts.chapters - The chapters of the book, in order.
 * @param opts.nextToken - Claims the book.
 * @param opts.navigateSync - Shows a chapter.
 */
export function runCoverOpenAnimation(opts: {
    isPc: boolean;
    coverState: 'front' | 'back' | 'open';
    isBm: boolean;
    resolvedIdx: number;
    lifted: number[];
    startDeg?: number;
    stageEl: HTMLElement | null;
    closedBoardEl: HTMLElement | null;
    closedSpRibbonEl: HTMLElement | null;
    closedTailVisEl: HTMLElement | null;
    turnLayerEl: HTMLElement | null;
    chapters: ChapterMeta[];
    nextToken: () => () => boolean;
    navigateSync: (idx: number) => void;
}): void {
    const {
        isPc,
        coverState,
        chapters,
        isBm,
        resolvedIdx,
        lifted,
        startDeg,
        stageEl,
        closedBoardEl,
        closedSpRibbonEl,
        closedTailVisEl,
        turnLayerEl,
        nextToken,
        navigateSync,
    } = opts;
    const checkTok = nextToken();
    if (isPc && closedBoardEl && !prefersReducedMotion()) {
        const tipEl = stageEl?.querySelector<HTMLElement>('.closed-ribbon-tip') ?? null;
        const finishPcCover = registerTurnCleanup(() => navigateSync(resolvedIdx));
        animatePcCoverSwing({
            boardEl: closedBoardEl,
            spRibbonEl: closedSpRibbonEl,
            tailVisEl: closedTailVisEl,
            tipEl,
            isFront: coverState === 'front',
            opening: true,
            isBm,
            startDeg,
            checkToken: checkTok,
            onDone: finishPcCover,
        });
        return;
    }
    if (!isPc && coverState === 'front' && !prefersReducedMotion()) {
        const coverEl = stageEl?.querySelector('[data-test="closed-cover-front"]');
        const coverHtml = coverEl ? coverEl.outerHTML : '';
        navigateSync(resolvedIdx);
        const postTurnLayer = stageEl?.querySelector<HTMLElement>('.curl-layer') ?? turnLayerEl;
        animatePadFrontCoverHinge({
            turnLayer: postTurnLayer,
            coverHtml,
            opening: true,
            checkToken: checkTok,
            /**
             * The page is already shown.
             */
            onDone: () => {},
        });
        return;
    }
    // The back cover of the pad stays until the last page has come down on it.
    const board = stageEl?.querySelector('[data-test="closed-cover-back"]')?.outerHTML ?? '';
    navigateSync(resolvedIdx);
    if (!isPc && coverState === 'back' && !prefersReducedMotion()) {
        const under = { html: stripSnapshotIds(board), isPage: false };
        rollPadPage({ stageEl, lifted, chapters, forward: false, checkToken: checkTok, under });
    }
}
