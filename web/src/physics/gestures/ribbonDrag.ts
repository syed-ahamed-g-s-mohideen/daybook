/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { Gesture } from './context';

/**
 * Pulls the ribbon of the open hardcover down to lay the bookmark, or up to lift it.
 * @param gesture - What the drag handlers work with.
 */
export function bindRibbonDrag(gesture: Gesture): void {
    const { stageEl, isPc, coverState, bookmarkedIdx, activeIdx, listen, paperShellEl, suppressNextClick, book } =
        gesture;

    // 2. PC Open Spine Bookmark Ribbon pull/lift
    const spineRibbon = stageEl.querySelector<HTMLElement>('[data-test="spine-ribbon"]');
    if (isPc && coverState === 'open' && spineRibbon) {
        const isLaid = bookmarkedIdx === activeIdx;
        listen(spineRibbon, (startEv) => {
            if (startEv.button !== 0) return;
            const pid = startEv.pointerId;
            const startY = startEv.clientY;
            const shellH = paperShellEl?.getBoundingClientRect().height ?? 640;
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
                if (!isLaid) {
                    spineRibbon.style.height = `${Math.max(36, Math.min(shellH + 34, 44 + Math.max(0, dy)))}px`;
                    spineRibbon.style.opacity = '1';
                } else {
                    spineRibbon.style.bottom = `${-36 + Math.max(0, Math.min(shellH, -dy))}px`;
                }
            };

            /**
             * Lets the ribbon go, and lays or lifts the bookmark if it was pulled far enough.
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
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
                window.removeEventListener('pointercancel', onUp);
                if (!moved) return;
                suppressNextClick();
                if (!isLaid && lastDy > 55) book.current.onToggleBookmark(activeIdx);
                else if (isLaid && -lastDy > 75) book.current.onToggleBookmark(null);
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
            window.addEventListener('pointercancel', onUp);
        });
    }
}
