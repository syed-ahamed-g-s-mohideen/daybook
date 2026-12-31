/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { Gesture } from './context';
import { animateScalar, prefersReducedMotion } from '../motion';
import { createPcCloseCoverSession } from '../pcCoverClose';

/**
 * Drags an outer strip of the open hardcover to close it, following the pointer.
 * @param gesture - What the drag handlers work with.
 */
export function bindCloseStripDrags(gesture: Gesture): void {
    const {
        isPc,
        coverState,
        paperShellEl,
        stageEl,
        listen,
        book,
        profileName,
        profileIcon,
        themeLabel,
        themeIcon,
        activeIdx,
        bookmarkedIdx,
        chapters,
        suppressNextClick,
    } = gesture;

    // 1b. PC Open-Book outer leather close strips (smooth interactive 3D cover close following cursor!)
    if (isPc && coverState === 'open' && paperShellEl) {
        stageEl.querySelectorAll<HTMLElement>('[data-cover-close]').forEach((strip) => {
            const which = strip.dataset.coverClose === 'back' ? 'back' : 'front';
            listen(strip, (startEv) => {
                if (startEv.button !== 0 || prefersReducedMotion()) return;
                startEv.preventDefault();
                const pid = startEv.pointerId;
                const startX = startEv.clientX;
                const box = paperShellEl.getBoundingClientRect();
                let moved = false;
                let captured = false;
                let progress = 0;
                let closeSess: { update: (p: number) => void; cleanup: () => void } | null = null;
                /**
                 * Whether this drag still owns the book. A drag that has not started owns nothing.
                 * @returns False.
                 */
                let checkTok: () => boolean = () => false;
                let released = false;

                /**
                 * Closes the cover as far as the pointer has gone.
                 * @param ev - Where the pointer is now.
                 */
                const onMove = (ev: PointerEvent) => {
                    if (released) return;
                    const dx = ev.clientX - startX;
                    if (!moved && Math.abs(dx) > 5) {
                        moved = true;
                        try {
                            stageEl.setPointerCapture(pid);
                            captured = true;
                        } catch {
                            /* ignore */
                        }
                        checkTok = book.current.nextToken();
                        closeSess = createPcCloseCoverSession({
                            paperShellEl,
                            which,
                            profileName,
                            profileIcon,
                            themeLabel,
                            themeIcon,
                            activeIdx,
                            isBm: bookmarkedIdx === activeIdx,
                            chapters,
                        });
                    }
                    if (!moved || !closeSess) return;
                    const raw = which === 'front' ? dx / (box.width * 0.45) : -dx / (box.width * 0.45);
                    progress = Math.max(0, Math.min(1, raw));
                    closeSess.update(progress);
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
                    if (!moved || !closeSess) return;
                    suppressNextClick();
                    const activeClose = closeSess;
                    const commit = progress > 0.22;
                    animateScalar(
                        progress,
                        commit ? 1 : 0,
                        Math.round(320 * Math.max(0.2, commit ? 1 - progress : progress)),
                        checkTok,
                        (p) => activeClose.update(p),
                        () => {
                            if (commit) book.current.onCoverState(which);
                            activeClose.cleanup();
                        },
                        () => activeClose.cleanup(),
                    );
                };

                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
                window.addEventListener('pointercancel', onUp);
            });
        });
    }
}
