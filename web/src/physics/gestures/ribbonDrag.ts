/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { Gesture } from './context';

/**
 * Drags the ribbon to set the bookmark.
 * @param gesture - What the drag handlers work with.
 */
export function bindRibbonDrag(gesture: Gesture): void {
    const { stageEl, isPc, coverState, markedSpread, spread, listen, paperShellEl, suppressNextClick, book } = gesture;

    const spineRibbon = stageEl.querySelector<HTMLElement>('[data-test="spine-ribbon"]');
    if (isPc && coverState === 'open' && spineRibbon) {
        const isLaid = markedSpread === spread;
        const isAtHead = spineRibbon.dataset.place === 'loose'; // It is pulled down, the others up.
        listen(spineRibbon, (startEv) => {
            if (startEv.button !== 0) return;
            const pid = startEv.pointerId;
            const startY = startEv.clientY;
            const shellH = paperShellEl?.getBoundingClientRect().height ?? 640;
            const restHeight = spineRibbon.offsetHeight;
            let moved = false;
            let captured = false;
            let lastDy = 0;
            let released = false;

            /**
             * Draws the ribbon where it is pulled to.
             * @param ev - Where the pointer is now.
             */
            const onMove = (ev: PointerEvent) => {
                if (released) return;
                const dy = ev.clientY - startY;
                if (!moved && Math.abs(dy) > 5) {
                    moved = true;
                    try {
                        stageEl.setPointerCapture(pid);
                        captured = true;
                    } catch {
                        /* ignore */
                    }
                }
                if (!moved) return;
                lastDy = dy;
                spineRibbon.style.transition = 'none';
                if (isLaid) {
                    spineRibbon.style.bottom = `${Math.max(0, Math.min(shellH, -dy))}px`;
                } else {
                    spineRibbon.style.zIndex = '33'; // Over the page while it is pulled.
                    const pulled = Math.max(0, isAtHead ? dy : -dy);
                    spineRibbon.style.height = `${Math.min(shellH, restHeight + pulled)}px`;
                }
            };

            /**
             * Releases the ribbon.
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
                spineRibbon.style.transition = '';
                spineRibbon.style.height = '';
                spineRibbon.style.bottom = '';
                spineRibbon.style.zIndex = '';
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
                window.removeEventListener('pointercancel', onUp);
                if (!moved) return;
                suppressNextClick();
                if (!isLaid && (isAtHead ? lastDy : -lastDy) > 55) book.current.onToggleBookmark(spread);
                else if (isLaid && -lastDy > 75) book.current.onToggleBookmark(null);
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
            window.addEventListener('pointercancel', onUp);
        });
    }
}
