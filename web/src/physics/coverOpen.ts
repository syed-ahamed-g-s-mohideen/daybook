/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { ChapterMeta } from './types';
import { animateScalar, flushActiveTurnCleanup, prefersReducedMotion, registerTurnCleanup } from './motion';
import { padPageCls } from './padRoll';
import { rollPadPage } from './padCoverClose';
import { scrollCopies, stripSnapshotIds } from './pageCopies';

/**
 * Syncs the continuous crimson silk bookmark ribbon position & z-index across 0°..180° PC cover swing.
 * @param spRibbon - Inner spine ribbon element.
 * @param tailVis - Optional closed ribbon tail element.
 * @param tipEl - Optional hover tooltip badge.
 * @param isFront - True when swinging Front Cover, false for Back Cover.
 * @param isBm - True when the target chapter has the bookmark ribbon laid in its crease.
 * @param absDeg - Current cover opening angle in degrees [0..180].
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
        spRibbon.style.top = '14px';
        spRibbon.style.bottom = '';
        spRibbon.style.left = isFront ? '0' : 'auto';
        spRibbon.style.right = isFront ? 'auto' : '0';
        spRibbon.style.transform = `translate3d(${isFront ? '-50%' : '50%'}, 0, 2.5px)`;
        spRibbon.style.opacity = absDeg < 158 ? '0' : Math.min(1, (absDeg - 158) / 18).toFixed(3);
        if (tailVis) {
            const retract = Math.max(0, Math.min(1, absDeg / 65));
            tailVis.style.opacity = (1 - retract).toFixed(3);
            tailVis.style.bottom = `${(-22 + retract * 20).toFixed(1)}px`;
        }
    }
}

/**
 * Animates opening or closing the PC 3D spine-locked hardcover (0° <-> ±180°).
 * @param opts - Flipper board element, ribbon elements, direction, bookmark flag, and completion callback.
 * @param opts.boardEl - The cover that swings.
 * @param opts.spRibbonEl - Ribbon on the spine.
 * @param opts.tailVisEl - End of the ribbon below the book.
 * @param opts.tipEl - Tip of the ribbon.
 * @param opts.isFront - Whether it is the front cover.
 * @param opts.opening - Whether it opens rather than closes.
 * @param opts.isBm - Whether the ribbon marks this chapter.
 * @param opts.startDeg - Angle to start at, where a drag left it.
 * @param opts.checkToken - Says whether this transition still owns the book.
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
        Math.round(440 * rem),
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
 * Animates the Tablet & Phone 3D top-spiral hinged Front Cover (rotateX 0° <-> 94°).
 * @param opts - Turn layer, cover HTML, opening direction, start progress, token check, and completion callback.
 * @param opts.turnLayer - Layer that holds the moving cover.
 * @param opts.coverHtml - Markup of the cover.
 * @param opts.opening - Whether it opens rather than closes.
 * @param opts.pageHtml - Page that the cover comes down on.
 * @param opts.startProgress - How far along it starts.
 * @param opts.checkToken - Says whether this transition still owns the book.
 * @param opts.onDone - Runs when the cover has arrived.
 */
export function animatePadFrontCoverHinge(opts: {
    turnLayer: HTMLElement | null;
    coverHtml: string;
    opening: boolean;
    pageHtml?: string; // page that the cover comes down on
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
 * Orchestrates opening from Closed Front/Back Cover across PC (3D spine swing) and Pad (3D top-spiral hinge).
 * @param opts - Refs, viewport mode, cover state, bookmark match, token factory, and synchronous navigation callback.
 * @param opts.isPc - Whether the book is the two-page one.
 * @param opts.coverState - Which cover lies on top, or open.
 * @param opts.isBm - Whether the ribbon marks the chapter opened.
 * @param opts.resolvedIdx - Chapter to open at.
 * @param opts.startDeg - Angle at which a drag left the cover.
 * @param opts.stageEl - The stage that holds the book.
 * @param opts.closedBoardEl - The closed cover of the two-page book.
 * @param opts.closedSpRibbonEl - Ribbon on its spine.
 * @param opts.closedTailVisEl - End of the ribbon below it.
 * @param opts.turnLayerEl - Layer for moving copies.
 * @param opts.chapters - The chapters of the book, in order.
 * @param opts.nextToken - Claims the book and says later whether the claim still holds.
 * @param opts.navigateSync - Draws the open book at a chapter at once.
 */
export function runCoverOpenAnimation(opts: {
    isPc: boolean;
    coverState: 'front' | 'back' | 'open';
    isBm: boolean;
    resolvedIdx: number;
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
             * Nothing is left to do, since the page below is shown before the cover lifts.
             */
            onDone: () => {},
        });
        return;
    }
    navigateSync(resolvedIdx);
    if (!isPc && coverState === 'back' && !prefersReducedMotion()) {
        rollPadPage({ stageEl, activeIdx: resolvedIdx, chapters, forward: false, checkToken: checkTok });
    }
}
