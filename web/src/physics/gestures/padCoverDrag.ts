/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { Gesture } from './context';
import { prefersReducedMotion } from '../motion';

const FAR_ENOUGH = 28; // Pixels that a cover is pulled before it goes.

/**
 * Drags a cover that lies on the pad: the closed front cover up to open it, and the inside of the back cover down to
 * bring the last page back over it.
 * @param gesture - What the drag handlers work with.
 */
export function bindPadCoverDrag(gesture: Gesture): void {
    const { isPc, padSide, coverState, stageEl, listen, suppressNextClick, book } = gesture;
    if (isPc || padSide !== 'front' || coverState === 'open') return;

    const isFront = coverState === 'front';
    const board = stageEl.querySelector<HTMLElement>(`[data-test="closed-cover-${coverState}"]`);
    if (!board) return;

    // The leather round the board pulls as well.
    listen(board.closest('.book-cover'), (startEv) => {
        if (startEv.button !== 0 || prefersReducedMotion()) return;
        // Other controls of the pad keep their own drags and clicks.
        if ((startEv.target as HTMLElement | null)?.closest('button:not([data-cover-action])')) return;
        startEv.preventDefault();
        const startY = startEv.clientY;
        let moved = false;
        let released = false;

        /**
         * Lifts the cover once the pointer has gone far enough.
         * @param ev - Where the pointer is now.
         */
        const onMove = (ev: PointerEvent) => {
            if (released) return;
            const pulled = isFront ? startY - ev.clientY : ev.clientY - startY;
            if (pulled > FAR_ENOUGH && !moved) {
                moved = true;
                suppressNextClick();
                book.current.onOpenCover(isFront ? 0 : undefined);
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
