/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { CurlSession } from '../types';
import type { Gesture } from './context';
import { animateCornerArc, createPcPaperCurlSession } from '../pcCurl';
import { animateScalar, prefersReducedMotion, registerTurnCleanup, releasePath } from '../motion';
import { createPcCloseCoverSession } from '../pcCoverClose';
import { mountUnifiedPadSheetRoll } from '../padRoll';
import { rememberScroll, takePage } from '../pageCopies';

/**
 * Drags a page corner or a chapter tab, so that the page follows the pointer.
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
        book,
        paperShellEl,
        turnLayerEl,
        stageEl,
        profileName,
        profileIcon,
        themeLabel,
        themeIcon,
        bookmarkedIdx,
        navEl,
        suppressNextClick,
    } = gesture;

    // 4. Interactive Page & Tab Dragging (PC diagonal 2D fold + Pad unified sheet+tab roll)
    /**
     * Lets a handle drag a page or a tab over.
     * @param handle - What can be grabbed.
     * @param forward - Whether the turn goes on in the book.
     * @param targetIdx - Chapter the turn leads to, past either end for a cover.
     * @param isTabGrab - Whether the handle is a chapter tab.
     */
    const attachPageOrTabDrag = (handle: HTMLElement, forward: boolean, targetIdx: number, isTabGrab: boolean) => {
        // The back of the pad holds only the pages that are turned.
        if (!isPc && padSide === 'back' && (targetIdx < 0 || targetIdx >= padTurnedCount)) return;
        listen(handle, (startEv) => {
            if (startEv.button !== 0 || prefersReducedMotion()) return;
            startEv.preventDefault();
            const pid = startEv.pointerId;
            const startX = startEv.clientX;
            const startY = startEv.clientY;
            let moved = false;
            let captured = false;
            let session: CurlSession | null = null;
            let closeSess: { update: (p: number) => void; cleanup: () => void } | null = null;
            let closeProgress = 0;
            const isClosingCover = isPc && coverState === 'open' && (targetIdx < 0 || targetIdx >= chapters.length);
            const closeTarget: 'front' | 'back' = targetIdx < 0 ? 'front' : 'back';
            let targetPt: [number, number] | null = null;
            let renderPt: [number, number] | null = null;
            let rafId = 0;
            let lastTime = performance.now();
            let vx = 0;
            /**
             * Whether this drag still owns the book. A drag that has not started owns nothing.
             * @returns False.
             */
            let checkTok: () => boolean = () => false;
            let released = false;
            const origIdx = activeIdx;
            const isLastPadPage = !isPc && targetIdx >= chapters.length;
            /**
             * Puts the pages back as they were scrolled. A drag that never started moved none.
             */
            let putScrollBack = () => {};
            // Shows the page that comes, or the one that was there, while nothing is decided.
            /**
             * Draws the page of a chapter.
             * @param idx - Position of the chapter.
             */
            const show = (idx: number) => {
                if (isLastPadPage) book.current.onCoverState(idx === origIdx ? 'open' : 'back');
                else book.current.onShowChapter(idx);
            };

            if (!paperShellEl || !turnLayerEl) return;
            const box = paperShellEl.getBoundingClientRect();
            const coverBox = (stageEl.querySelector('.book-cover') ?? paperShellEl).getBoundingClientRect();
            const grabAnchorX = Math.max(0, Math.min(box.width, startX - box.left));
            const grabAnchorY = Math.max(0, Math.min(box.height, startY - box.top));
            const maxBottomBound = Math.max(coverBox.bottom + 36, startY + 32);
            const minTopBound = Math.min(coverBox.top - 48, startY - 48);

            /**
             * Moves the drawn corner a step towards the pointer, each frame until it is there.
             */
            const pumpDrag = () => {
                rafId = 0;
                if (!session || !targetPt || !renderPt || !checkTok()) return;
                renderPt[0] += (targetPt[0] - renderPt[0]) * 0.42;
                renderPt[1] += (targetPt[1] - renderPt[1]) * 0.42;
                session.update(renderPt[0], renderPt[1], grabAnchorX);
                if (Math.hypot(targetPt[0] - renderPt[0], targetPt[1] - renderPt[1]) > 0.4) {
                    rafId = requestAnimationFrame(pumpDrag);
                }
            };

            /**
             * Starts the turn once the pointer has moved, and follows it.
             * @param ev - Where the pointer is now.
             */
            const onMove = (ev: PointerEvent) => {
                if (released) return;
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
                        // The cover opens where a click opens it, and a tab at its own chapter.
                        book.current.onOpenCover(isTabGrab ? targetIdx : undefined);
                        onUp();
                        return;
                    }
                    if (!isPc && targetIdx < 0) {
                        suppressNextClick();
                        book.current.onCloseCover('front');
                        onUp();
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
                            activeIdx: origIdx,
                            isBm: bookmarkedIdx === origIdx,
                            chapters,
                        });
                        closeProgress = 0;
                    } else if (isPc) {
                        const pcLeft = paperShellEl.querySelector<HTMLElement>('#pc-left');
                        const pcRight = paperShellEl.querySelector<HTMLElement>('#pc-right');
                        const oldHalfHtml = takePage(forward ? pcRight : pcLeft);
                        const oldOppositeHalfHtml = takePage(forward ? pcLeft : pcRight);
                        show(targetIdx);
                        const newOppositeHalfHtml = takePage(
                            paperShellEl.querySelector<HTMLElement>(forward ? '#pc-left' : '#pc-right'),
                        );
                        session = createPcPaperCurlSession({
                            turnLayer: turnLayerEl,
                            shellEl: paperShellEl,
                            stageEl,
                            oldHalfHtml,
                            oldOppositeHalfHtml,
                            newOppositeHalfHtml,
                            forward,
                            fromIdx: origIdx,
                            toIdx: targetIdx,
                            chapters,
                            anchorY: grabAnchorY,
                            isTabGrab,
                        });
                        targetPt = [session.cx, session.cy];
                        renderPt = [session.cx, session.cy];
                    } else {
                        const padLive = paperShellEl.querySelector<HTMLElement>('#pad-live') ?? paperShellEl;
                        const outgoingHtml = takePage(padLive);
                        show(targetIdx);
                        const incomingHtml = takePage(
                            paperShellEl.querySelector<HTMLElement>('#pad-live') ?? paperShellEl,
                        );
                        const lo = Math.min(origIdx, targetIdx);
                        const hi = Math.max(origIdx, targetIdx);
                        const liftedIndices: number[] = [];
                        if (padSide === 'front') {
                            for (let k = lo; k < hi; k++) liftedIndices.push(k);
                        } else {
                            for (let k = lo + 1; k <= hi; k++) liftedIndices.push(k);
                        }
                        const padRoll = mountUnifiedPadSheetRoll({
                            turnLayer: turnLayerEl,
                            shellEl: paperShellEl,
                            navEl,
                            curlingHtml: forward ? outgoingHtml : incomingHtml,
                            liftedIndices,
                            topCurlingIdx: forward ? origIdx : targetIdx,
                            chapters,
                            fromHasRoll: padSide === 'back' ? origIdx < chapters.length - 1 : origIdx > 0,
                            toHasRoll: padSide === 'back' ? targetIdx < chapters.length - 1 : targetIdx > 0,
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
                if (!moved || !session || !targetPt) return;

                let px: number;
                let py: number;
                if (isPc) {
                    if (isTabGrab) {
                        const pullX = forward ? Math.max(8, startX - ev.clientX) : Math.max(8, ev.clientX - startX);
                        px = forward ? box.width - pullX : pullX;
                        py = session.cy + (ev.clientY - startY) * 0.12;
                    } else {
                        px = ev.clientX - box.left;
                        py = Math.max(0, Math.min(box.height, ev.clientY - box.top));
                    }
                } else if (forward) {
                    const liftY = Math.max(0, startY - ev.clientY);
                    px = Math.max(0, Math.min(box.width, ev.clientX - box.left));
                    py = box.height - liftY * 2.05;
                } else {
                    const pullY = Math.max(0, ev.clientY - startY);
                    const frac = Math.min(1, pullY / (box.height * 0.92));
                    px = Math.max(0, Math.min(box.width, ev.clientX - box.left));
                    py = -box.height * 0.95 + frac * (box.height * 1.95);
                }
                const now = performance.now();
                const dt = Math.max(1, now - lastTime);
                if (targetPt) vx = (px - targetPt[0]) / dt;
                lastTime = now;
                targetPt = [px, py];
                if (!rafId) rafId = requestAnimationFrame(pumpDrag);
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
                if (!moved || !session || !renderPt) return;
                suppressNextClick();

                const curPt = renderPt;
                const { commit, endPt, ctrlPt } = releasePath(session, curPt, isPc, forward, vx);
                const activeSess = session;
                // It also runs when something else starts before the page has settled.
                const settle = registerTurnCleanup(() => {
                    if (!commit) {
                        show(origIdx);
                        putScrollBack();
                    } else if (!isLastPadPage) {
                        book.current.navigateSync(targetIdx);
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

    stageEl.querySelectorAll<HTMLElement>('[data-peel]').forEach((peel) => {
        const forward = peel.dataset.peel === 'next';
        const target =
            !isPc && padSide === 'back'
                ? forward
                    ? activeIdx - 1
                    : activeIdx + 1
                : forward
                  ? activeIdx + 1
                  : activeIdx - 1;
        attachPageOrTabDrag(peel, forward, target, false);
    });

    if (isPc && coverState === 'open') {
        stageEl.querySelectorAll<HTMLElement>('[data-tab-side]').forEach((tabEl) => {
            if (tabEl.classList.contains('is-hidden-slot')) return;
            const idx = Number(tabEl.dataset.tab);
            const isLeft = tabEl.dataset.tabSide === 'left';
            const target = isLeft ? idx : idx === activeIdx ? activeIdx + 1 : idx;
            attachPageOrTabDrag(tabEl, !isLeft, target, true);
        });
    } else if (!isPc && navEl) {
        navEl.querySelectorAll<HTMLElement>('[data-tab]').forEach((tabEl) => {
            if (tabEl.classList.contains('is-hidden-slot')) return;
            const idx = Number(tabEl.dataset.tab);
            if (padSide === 'back') {
                const forward = idx <= activeIdx;
                const target = idx === activeIdx ? activeIdx - 1 : idx;
                attachPageOrTabDrag(tabEl, forward, target, true);
            } else if (coverState === 'front') {
                attachPageOrTabDrag(tabEl, true, idx, true);
            } else {
                const forward = idx >= activeIdx;
                const target = idx === activeIdx ? activeIdx + 1 : idx;
                attachPageOrTabDrag(tabEl, forward, target, true);
            }
        });
    }
}
