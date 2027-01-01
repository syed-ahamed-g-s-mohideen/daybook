/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { Gesture } from './context';
import { animateScalar, flushActiveTurnCleanup, prefersReducedMotion } from '../motion';
import { syncPcCoverRibbon } from '../coverOpen';

/**
 * Drags the closed cover open.
 * @param gesture - What the drag handlers work with.
 */
export function bindClosedCoverDrag(gesture: Gesture): void {
    const {
        isPc,
        coverState,
        closedBoardEl,
        stageEl,
        chapters,
        listen,
        closedSpRibbonEl,
        closedTailVisEl,
        markedSpread,
        spread,
        spreads,
        starts,
        book,
        suppressNextClick,
    } = gesture;

    if (isPc && coverState !== 'open' && closedBoardEl) {
        const isFront = coverState === 'front';
        const tipEl = stageEl.querySelector<HTMLElement>('.closed-ribbon-tip');
        /**
         * Lets an element of the closed book drag its cover open.
         * @param el - What can be grabbed.
         * @param targetTab - Chapter to open.
         */
        const attachClosedDrag = (el: HTMLElement, targetTab?: number) => {
            listen(el, (startEv) => {
                if (startEv.button !== 0 || prefersReducedMotion()) return;
                if (
                    (startEv.target as HTMLElement | null)?.closest(
                        '[data-test="theme-toggle"], [data-test="closed-ribbon"], [data-test="cover-sign-out"]',
                    )
                )
                    return;
                startEv.preventDefault();
                const pid = startEv.pointerId;
                const startX = startEv.clientX;
                const box = closedBoardEl.getBoundingClientRect();
                const stageBox = stageEl.getBoundingClientRect();
                let moved = false;
                let captured = false;
                let curDeg = 0;
                let lastX = startX;
                let lastTime = performance.now();
                let vx = 0;
                let released = false;
                const resolvedIdx = targetTab ?? (isFront ? 0 : chapters.length - 1);
                // The page that the swing opens to: the back cover itself opens on the last one.
                const opensAt = targetTab === undefined && !isFront ? spreads - 1 : starts[resolvedIdx];
                const isMarked = markedSpread === opensAt;

                /**
                 * Swings the cover with the pointer.
                 * @param ev - Where the pointer is now.
                 */
                const onMove = (ev: PointerEvent) => {
                    if (released) return;
                    if (
                        moved &&
                        (ev.clientX < stageBox.left - 32 ||
                            ev.clientX > stageBox.right + 32 ||
                            ev.clientY < box.top - 32 ||
                            ev.clientY > box.bottom + 32)
                    ) {
                        onUp();
                        return;
                    }
                    const dx = ev.clientX - startX;
                    if (!moved && Math.abs(dx) > 5) {
                        moved = true;
                        flushActiveTurnCleanup();
                        book.current.onLayOpenAt(opensAt);
                        try {
                            stageEl.setPointerCapture(pid);
                            captured = true;
                        } catch {
                            /* ignore */
                        }
                    }
                    if (!moved) return;
                    const now = performance.now();
                    const dt = Math.max(1, now - lastTime);
                    vx = (ev.clientX - lastX) / dt;
                    lastX = ev.clientX;
                    lastTime = now;
                    const frac = isFront
                        ? Math.max(0, Math.min(1, -dx / (box.width * 0.85)))
                        : Math.max(0, Math.min(1, dx / (box.width * 0.85)));
                    curDeg = isFront ? -frac * 180 : frac * 180;
                    closedBoardEl.style.transform = `rotateY(${curDeg.toFixed(2)}deg)`;
                    syncPcCoverRibbon(closedSpRibbonEl, closedTailVisEl, tipEl, isFront, isMarked, Math.abs(curDeg));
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
                    if (!moved) return;
                    suppressNextClick();
                    const flickOpen = isFront ? -vx > 0.25 : vx > 0.25;
                    if (Math.abs(curDeg) > 26 || flickOpen) {
                        book.current.onOpenCover(targetTab, curDeg);
                    } else {
                        const checkTok = book.current.nextToken();
                        animateScalar(
                            curDeg,
                            0,
                            260,
                            checkTok,
                            (d) => {
                                closedBoardEl.style.transform = `rotateY(${d.toFixed(2)}deg)`;
                                syncPcCoverRibbon(
                                    closedSpRibbonEl,
                                    closedTailVisEl,
                                    tipEl,
                                    isFront,
                                    isMarked,
                                    Math.abs(d),
                                );
                            },
                            () => {
                                closedBoardEl.style.transform = '';
                                syncPcCoverRibbon(closedSpRibbonEl, closedTailVisEl, tipEl, isFront, isMarked, 0);
                                book.current.onLayOpenAt(spread);
                            },
                        );
                    }
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
                window.addEventListener('pointercancel', onUp);
            });
        };

        attachClosedDrag(closedBoardEl);
        stageEl.querySelectorAll<HTMLElement>('[data-tab-side]').forEach((tabBtn) => {
            attachClosedDrag(tabBtn, Number(tabBtn.dataset.tab));
        });

        const ribbonHit = stageEl.querySelector<HTMLElement>('[data-test="closed-ribbon"]');
        const ribbonVis = closedTailVisEl ?? closedSpRibbonEl;
        if (ribbonHit && markedSpread !== null) {
            listen(ribbonHit, (startEv) => {
                if (startEv.button !== 0 || prefersReducedMotion()) return;
                startEv.preventDefault();
                const startX = startEv.clientX;
                const startY = startEv.clientY;
                let moved = false;
                let released = false;

                /**
                 * Stretches the ribbon as it is pulled.
                 * @param ev - Where the pointer is now.
                 */
                const onMove = (ev: PointerEvent) => {
                    if (released) return;
                    const pullDist = Math.hypot(ev.clientX - startX, Math.max(0, ev.clientY - startY));
                    if (!moved && pullDist > 4) moved = true;
                    if (!moved || !ribbonVis) return;
                    const stretch = Math.min(26, pullDist * 0.6);
                    ribbonVis.style.transition = 'none';
                    ribbonVis.style.bottom = `${-22 - stretch}px`;
                };

                /**
                 * Puts the ribbon back, and opens at its chapter if it was pulled.
                 */
                const onUp = () => {
                    if (released) return;
                    released = true;
                    window.removeEventListener('pointermove', onMove);
                    window.removeEventListener('pointerup', onUp);
                    window.removeEventListener('pointercancel', onUp);
                    if (ribbonVis) {
                        ribbonVis.style.transition = '';
                        ribbonVis.style.bottom = '';
                    }
                    if (!moved) return;
                    suppressNextClick();
                    const chapter = starts.filter((start) => start <= markedSpread).length - 1;
                    book.current.onOpenCover(chapter, 0, markedSpread);
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
                window.addEventListener('pointercancel', onUp);
            });
        }
    }
}
