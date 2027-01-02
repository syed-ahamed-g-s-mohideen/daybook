/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { Gesture } from './context';
import { prefersReducedMotion } from '../motion';

/**
 * Drags the closed front cover of the pad up to open it.
 * @param gesture - What the drag handlers work with.
 */
export function bindPadCoverDrag(gesture: Gesture): void {
    const { isPc, coverState, stageEl, listen, suppressNextClick, book } = gesture;

    if (!isPc && coverState === 'front') {
        const padFrontBoard = stageEl.querySelector<HTMLElement>('[data-test="closed-cover-front"]');
        if (padFrontBoard) {
            // The leather round the board pulls it open as well.
            listen(padFrontBoard.closest('.book-cover'), (startEv) => {
                if (startEv.button !== 0 || prefersReducedMotion()) return;
                // Other controls of the pad keep their own drags and clicks.
                if ((startEv.target as HTMLElement | null)?.closest('button:not([data-cover-action])')) return;
                startEv.preventDefault();
                const startY = startEv.clientY;
                let moved = false;
                let released = false;

                /**
                 * Opens the pad once the pointer has gone far enough up.
                 * @param ev - Where the pointer is now.
                 */
                const onMove = (ev: PointerEvent) => {
                    if (released) return;
                    const dy = startY - ev.clientY;
                    if (dy > 28 && !moved) {
                        moved = true;
                        suppressNextClick();
                        book.current.onOpenCover(0);
                        onUp();
                    }
                };

                /**
                 * Takes the drag handlers off.
                 */
                const onUp = () => {
                    if (released) return;
                    released = true;
                    window.removeEventListener('pointermove', onMove);
                    window.removeEventListener('pointerup', onUp);
                    window.removeEventListener('pointercancel', onUp);
                };

                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
                window.addEventListener('pointercancel', onUp);
            });
        }
    }
}
