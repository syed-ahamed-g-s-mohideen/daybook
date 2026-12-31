/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import { type Gesture, type GestureOptions, suppressNextClick } from './context';
import { bindCloseStripDrags } from './closeStripDrags';
import { bindClosedCoverDrag } from './closedCoverDrag';
import { bindPadCoverDrag } from './padCoverDrag';
import { bindPadRimDrags } from './padRimDrags';
import { bindPageDrags } from './pageDrags';
import { bindRibbonDrag } from './ribbonDrag';

/**
 * Binds every drag of the book.
 * @param opts - Elements, state and actions.
 * @returns Removes the handlers.
 */
export function bindInteractiveBookGestures(opts: GestureOptions): () => void {
    const {
        stageEl,
        profileName = 'Personal Journal',
        profileIcon = '📔',
        themeLabel = 'Forest',
        themeIcon = '🌿',
    } = opts;
    if (!stageEl) return () => {};

    const cleanups: (() => void)[] = [];
    /**
     * Binds a press handler.
     * @param el - The element, where the page has it.
     * @param handler - What a press does.
     */
    const listen = (el: Element | null, handler: (ev: PointerEvent) => void) => {
        if (!el) return;
        /**
         * Hands the event on as a pointer event.
         * @param ev - The event of the element.
         * @returns Nothing.
         */
        const fn = (ev: Event) => handler(ev as PointerEvent);
        el.addEventListener('pointerdown', fn);
        cleanups.push(() => el.removeEventListener('pointerdown', fn));
    };

    const gesture: Gesture = {
        ...opts,
        stageEl,
        profileName,
        profileIcon,
        themeLabel,
        themeIcon,
        listen,
        suppressNextClick,
    };
    // Listener order matters.
    bindClosedCoverDrag(gesture);
    bindCloseStripDrags(gesture);
    bindPadCoverDrag(gesture);
    bindRibbonDrag(gesture);
    bindPadRimDrags(gesture);
    bindPageDrags(gesture);

    return () => {
        cleanups.forEach((fn) => fn());
    };
}
