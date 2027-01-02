/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { CurlSession } from '../types';
import { backSheet, padSheet } from '../../utils/bookSpreads';
import type { Gesture } from './context';
import { animateCornerArc } from '../pcCurl';
import { createPcSheet, takeSpread } from '../pcSheet';
import { animateScalar, holdSheet, prefersReducedMotion, registerTurnCleanup, releasePath } from '../motion';
import { createPcCloseCoverSession } from '../pcCoverClose';
import { mountUnifiedPadSheetRoll } from '../padRoll';
import { rememberScroll, takePage } from '../pageCopies';

/**
 * Drags a page corner or tab.
 * @param gesture - What the drag handlers work with.
 */
export function bindPageDrags(gesture: Gesture): void {
    const {
        isPc,
        padSide,
        padTurnedCount,
        listen,
        coverState,
        chapters,
        activeIdx,
        spread,
        spreads,
        starts,
        partStarts,
        book,
        paperShellEl,
        turnLayerEl,
        stageEl,
        profileName,
        profileIcon,
        themeLabel,
        themeIcon,
        markedSpread,
        navEl,
        suppressNextClick,
    } = gesture;
    // The computer and the front of the open pad turn by spread; the back of the pad and a cover by chapter.
    const isFront = !isPc && padSide === 'front' && coverState === 'open';
    const isBySpread = isPc || isFront;

    /**
     * Lets a handle drag a page or a tab over.
     * @param handle - What can be grabbed.
     * @param forward - Whether the turn goes on in the book.
     * @param targetIdx - Destination spread, chapter of the back of the pad, or a cover.
     * @param isTabGrab - Whether the handle is a chapter tab.
     */
    const attachPageOrTabDrag = (handle: HTMLElement, forward: boolean, targetIdx: number, isTabGrab: boolean) => {
        // The back holds only turned pages.
        if (!isPc && padSide === 'back' && (targetIdx < 0 || targetIdx >= padTurnedCount)) return;
        listen(handle, (startEv) => {
            if (startEv.button !== 0 || prefersReducedMotion()) return;
            if (!isTabGrab && (startEv.target as Element).closest('[data-tab]')) return; // It has a pull of its own.
            startEv.preventDefault();
            const pid = startEv.pointerId;
            const startX = startEv.clientX;
            const startY = startEv.clientY;
            let moved = false;
            let captured = false;
            let session: CurlSession | null = null;
            let closeSess: { update: (p: number) => void; cleanup: () => void } | null = null;
            let closeProgress = 0;
            let held: ReturnType<typeof holdSheet> | null = null;
            let sheet: ReturnType<typeof createPcSheet> | null = null;
            const isClosingCover = isPc && coverState === 'open' && (targetIdx < 0 || targetIdx >= spreads);
            const closeTarget: 'front' | 'back' = targetIdx < 0 ? 'front' : 'back';
            let targetPt: [number, number] | null = null;
            let renderPt: [number, number] | null = null;
            let rafId = 0;
            let lastTime = performance.now();
            /**
             * Whether this drag owns the book.
             * @returns False.
             */
            let checkTok: () => boolean = () => false;
            let released = false;
            const origIdx = isBySpread ? spread : activeIdx;
            const isLastPadPage = isFront && targetIdx >= spreads;
            /**
             * Restores the scroll positions.
             */
            let putScrollBack = () => {};
            // Previews either page while undecided.
            /**
             * Draws a page.
             * @param idx - Spread, or chapter on the back of the pad.
             */
            const show = (idx: number) => {
                if (isLastPadPage) book.current.onCoverState(idx === origIdx ? 'open' : 'back');
                else if (isBySpread) book.current.onShowSpread(idx);
                else book.current.onShowChapter(idx);
            };

            if (!paperShellEl || !turnLayerEl) return;
            const box = paperShellEl.getBoundingClientRect();
            const coverBox = (stageEl.querySelector('.book-cover') ?? paperShellEl).getBoundingClientRect();
            const grabAnchorX = Math.max(0, Math.min(box.width, startX - box.left));
            const maxBottomBound = Math.max(coverBox.bottom + 36, startY + 32);
            const minTopBound = Math.min(coverBox.top - 48, startY - 48);

            /**
             * Eases the corner toward the pointer.
             */
            const pumpDrag = () => {
                rafId = 0;
                if (!session || !targetPt || !renderPt || !checkTok()) return;
                // The same share of the way for the same time, however often the screen draws.
                const now = performance.now();
                const share = 1 - Math.pow(0.5, Math.min(50, now - lastTime) / 16);
                lastTime = now;
                renderPt[0] += (targetPt[0] - renderPt[0]) * share;
                renderPt[1] += (targetPt[1] - renderPt[1]) * share;
                session.update(renderPt[0], renderPt[1], grabAnchorX);
                if (Math.hypot(targetPt[0] - renderPt[0], targetPt[1] - renderPt[1]) > 0.4) {
                    rafId = requestAnimationFrame(pumpDrag);
                }
            };

            let isShutting = false; // The pad shuts once pulled this far; letting go sooner leaves it open.
            /**
             * Starts the turn once the pointer has moved, and follows it.
             * @param ev - Where the pointer is now.
             */
            const onMove = (ev: PointerEvent) => {
                if (released) return;
                if (isShutting) {
                    if (ev.clientY - startY > 56) {
                        book.current.onCloseCover('front');
                        onUp();
                    }
                    return;
                }
                if (
                    moved &&
                    (ev.clientX < coverBox.left - 24 ||
                        ev.clientX > coverBox.right + 24 ||
                        ev.clientY < minTopBound ||
                        ev.clientY > maxBottomBound)
                ) {
                    onUp();
                    return;
                }
                const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
                if (!moved && dist > 6) {
                    moved = true;
                    try {
                        stageEl.setPointerCapture(pid);
                        captured = true;
                    } catch {
                        /* ignore */
                    }
                    if (coverState !== 'open') {
                        // Opens as a click would.
                        book.current.onOpenCover(isTabGrab ? targetIdx : undefined);
                        onUp();
                        return;
                    }
                    if (!isPc && targetIdx < 0) {
                        suppressNextClick();
                        isShutting = true;
                        return;
                    }
                    checkTok = book.current.nextToken();
                    if (!isClosingCover) putScrollBack = rememberScroll(paperShellEl);
                    if (isClosingCover) {
                        closeSess = createPcCloseCoverSession({
                            paperShellEl,
                            which: closeTarget,
                            profileName,
                            profileIcon,
                            themeLabel,
                            themeIcon,
                            isBm: markedSpread === spread,
                        });
                        closeProgress = 0;
                    } else if (isPc) {
                        const before = takeSpread(paperShellEl);
                        show(targetIdx);
                        sheet = createPcSheet({
                            turnLayer: turnLayerEl,
                            shellEl: paperShellEl,
                            before,
                            after: takeSpread(paperShellEl),
                            from: origIdx,
                            to: targetIdx,
                        });
                        held = holdSheet(sheet, checkTok);
                    } else {
                        const padLive = paperShellEl.querySelector<HTMLElement>('#pad-live') ?? paperShellEl;
                        const outgoingHtml = takePage(padLive);
                        show(targetIdx);
                        const incomingHtml = takePage(
                            paperShellEl.querySelector<HTMLElement>('#pad-live') ?? paperShellEl,
                        );
                        const turned = isFront
                            ? padSheet(starts, origIdx, targetIdx)
                            : backSheet(origIdx, targetIdx, chapters.length);
                        const padRoll = mountUnifiedPadSheetRoll({
                            turnLayer: turnLayerEl,
                            shellEl: paperShellEl,
                            navEl,
                            curlingHtml: forward ? outgoingHtml : incomingHtml,
                            liftedIndices: turned.lifted,
                            topCurlingIdx: turned.topIdx,
                            chapters,
                            fromHasRoll: turned.fromHasRoll,
                            toHasRoll: turned.toHasRoll,
                        });
                        if (!forward) {
                            show(origIdx);
                            putScrollBack();
                        }
                        session = padRoll.session;
                        const init: [number, number] = forward
                            ? [grabAnchorX, box.height]
                            : [grabAnchorX, -box.height * 0.95];
                        targetPt = [...init];
                        renderPt = [...init];
                    }
                }
                if (isClosingCover && closeSess) {
                    const dx = ev.clientX - startX;
                    const raw = closeTarget === 'front' ? dx / (box.width * 0.45) : -dx / (box.width * 0.45);
                    closeProgress = Math.max(0, Math.min(1, raw));
                    closeSess.update(closeProgress);
                    return;
                }
                if (moved && held) {
                    const pulled = forward ? startX - ev.clientX : ev.clientX - startX;
                    held.move(pulled / (box.width * 0.8));
                    return;
                }
                if (!moved || !session || !targetPt) return;

                let px: number;
                let py: number;
                if (forward) {
                    const liftY = Math.max(0, startY - ev.clientY);
                    px = Math.max(0, Math.min(box.width, ev.clientX - box.left));
                    py = box.height - liftY * 2.05;
                } else {
                    const pullY = Math.max(0, ev.clientY - startY);
                    const frac = Math.min(1, pullY / (box.height * 0.92));
                    px = Math.max(0, Math.min(box.width, ev.clientX - box.left));
                    py = -box.height * 0.95 + frac * (box.height * 1.95);
                }
                targetPt = [px, py];
                if (!rafId) {
                    lastTime = performance.now();
                    rafId = requestAnimationFrame(pumpDrag);
                }
            };

            /**
             * Ends the drag, and lets the move finish or take itself back.
             */
            const onUp = () => {
                if (released) return;
                released = true;
                if (captured) {
                    try {
                        stageEl.releasePointerCapture(pid);
                    } catch {
                        /* ignore */
                    }
                }
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
                window.removeEventListener('pointercancel', onUp);
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = 0;
                }
                if (isClosingCover && closeSess) {
                    suppressNextClick();
                    const activeClose = closeSess;
                    const commit = closeProgress > 0.22;
                    animateScalar(
                        closeProgress,
                        commit ? 1 : 0,
                        Math.round(320 * Math.max(0.2, commit ? 1 - closeProgress : closeProgress)),
                        checkTok,
                        (p) => activeClose.update(p),
                        () => {
                            if (commit) book.current.onCoverState(closeTarget);
                            activeClose.cleanup();
                        },
                        () => activeClose.cleanup(),
                    );
                    return;
                }
                if (moved && held) {
                    suppressNextClick();
                    held.release((turns) =>
                        // It also runs when something else starts before the page has settled.
                        registerTurnCleanup(() => {
                            if (turns) book.current.navigateSpread(targetIdx);
                            else {
                                show(origIdx);
                                putScrollBack();
                            }
                            sheet!.cleanup();
                        }),
                    );
                    return;
                }
                if (!moved || !session || !renderPt) return;
                suppressNextClick();

                const curPt = renderPt;
                const { commit, endPt, ctrlPt } = releasePath(session, curPt, forward);
                const activeSess = session;
                // Also runs if another turn starts first.
                const settle = registerTurnCleanup(() => {
                    if (!commit) {
                        show(origIdx);
                        putScrollBack();
                    } else if (isFront) {
                        if (!isLastPadPage) book.current.navigateSpread(targetIdx);
                    } else {
                        book.current.onShowChapter(targetIdx);
                    }
                    activeSess.cleanup();
                });
                animateCornerArc(
                    {
                        ...activeSess,
                        /**
                         * Draws the settling page, held across where the pointer took it.
                         * @param x - Across.
                         * @param y - Down.
                         * @returns Nothing.
                         */
                        update: (x, y) => activeSess.update(x, y, grabAnchorX),
                    },
                    curPt,
                    ctrlPt,
                    endPt,
                    360,
                    checkTok,
                    settle,
                    'out',
                );
            };

            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
            window.addEventListener('pointercancel', onUp);
        });
    };

    stageEl.querySelectorAll<HTMLElement>('[data-peel]:not([hidden])').forEach((peel) => {
        const forward = peel.dataset.peel === 'next';
        const step = forward ? 1 : -1;
        const target = isPc || padSide === 'front' ? spread + step : activeIdx - step;
        attachPageOrTabDrag(peel, forward, target, false);
    });

    if (isPc && coverState === 'open') {
        // The chapter tabs and the part tabs at the foot.
        stageEl.querySelectorAll<HTMLElement>('[data-leaf]').forEach((tabEl) => {
            if (tabEl.classList.contains('is-hidden-slot')) return;
            const start = Number(tabEl.dataset.start);
            const isLeft = tabEl.dataset.side === 'left';
            // Pulling the tab of the open page turns that page.
            const target = !isLeft && start === spread ? spread + 1 : start;
            attachPageOrTabDrag(tabEl, !isLeft, target, true);
        });
    } else if (!isPc) {
        if (isFront) {
            // The folder tabs of a chapter's parts are pulled like its chapter tabs.
            stageEl.querySelectorAll<HTMLElement>('#pad-live [data-part]').forEach((tabEl) => {
                const [key, part] = tabEl.dataset.part!.split('-');
                const start = partStarts[key][Number(part)];
                const target = start === spread ? spread + 1 : start;
                attachPageOrTabDrag(tabEl, target > spread, target, true);
            });
        }
        stageEl.querySelectorAll<HTMLElement>('[data-tab]').forEach((tabEl) => {
            if (tabEl.classList.contains('is-hidden-slot')) return;
            const idx = Number(tabEl.dataset.tab);
            if (padSide === 'back') {
                const forward = idx <= activeIdx;
                const target = idx === activeIdx ? activeIdx - 1 : idx;
                attachPageOrTabDrag(tabEl, forward, target, true);
            } else if (coverState === 'front') {
                attachPageOrTabDrag(tabEl, true, idx, true);
            } else {
                // Pulling the tab of the open page turns that page.
                const target = starts[idx] === spread ? spread + 1 : starts[idx];
                attachPageOrTabDrag(tabEl, target > spread, target, true);
            }
        });
    }
}
