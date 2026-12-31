/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { Gesture } from './context';
import { animateScalar, prefersReducedMotion, registerTurnCleanup } from '../motion';
import { createPadFlip } from '../padFlip';

/**
 * Drags a side rim of the pad to turn it over.
 * @param gesture - What the drag handlers work with.
 */
export function bindPadRimDrags(gesture: Gesture): void {
    const { isPc, stageEl, listen, book, padTurnedCount, chapters, suppressNextClick } = gesture;

    // 3. Tablet & Phone left/right leather rim drag -> 18px 3D notebook flip!
    if (!isPc) {
        stageEl.querySelectorAll<HTMLElement>('[data-pad-side-drag]').forEach((strip) => {
            listen(strip, (startEv) => {
                if (startEv.button !== 0 || prefersReducedMotion()) return;
                const pid = startEv.pointerId;
                const dir = Number(strip.dataset.padSideDrag) || -1;
                const startX = startEv.clientX;
                const box = (stageEl.querySelector('#pad-3d-flipper') ?? stageEl).getBoundingClientRect();
                let flip: ReturnType<typeof createPadFlip> = null;
                /**
                 * Whether this drag still owns the book. A drag that has not started owns nothing.
                 * @returns False.
                 */
                let checkTok: () => boolean = () => false;
                let moved = false;
                let captured = false;
                let curDeg = 0;
                let released = false;

                /**
                 * Flips the pad as far as the pointer has gone sideways.
                 * @param ev - Where the pointer is now.
                 */
                const onMove = (ev: PointerEvent) => {
                    if (released) return;
                    const dx = ev.clientX - startX;
                    if (!moved && Math.abs(dx) > 6) {
                        moved = true;
                        try {
                            stageEl.setPointerCapture(pid);
                            captured = true;
                        } catch {
                            /* ignore */
                        }
                        checkTok = book.current.nextToken();
                        flip = createPadFlip(stageEl, padTurnedCount > 0 && padTurnedCount < chapters.length, () =>
                            book.current.onTurnPadOver(),
                        );
                    }
                    if (!moved) return;
                    const signed = dir > 0 ? Math.max(0, dx) : Math.max(0, -dx);
                    const frac = Math.min(1, signed / (box.width * 0.85));
                    curDeg = (dir > 0 ? 1 : -1) * frac * 180;
                    flip?.update(curDeg);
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
                    if (!moved || !flip) return;
                    suppressNextClick();
                    const { update, end } = flip;
                    const commit = Math.abs(curDeg) > 36;
                    const toDeg = commit ? dir * 180 : 0;
                    const finish = registerTurnCleanup(() => {
                        if (!commit) book.current.onTurnPadOver();
                        end();
                    });
                    const left = Math.abs(toDeg - curDeg) / 180;
                    animateScalar(
                        curDeg,
                        toDeg,
                        Math.round(460 * Math.max(0.3, left)),
                        checkTok,
                        update,
                        finish,
                        finish,
                    );
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
                window.addEventListener('pointercancel', onUp);
            });
        });
    }
}
