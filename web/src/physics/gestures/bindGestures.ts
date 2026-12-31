/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import { type Gesture, type GestureOptions, suppressNextClick } from './context';
import { bindCloseStripDrags } from './closeStripDrags';
import { bindClosedCoverDrag } from './closedCoverDrag';
import { bindPadCoverDrag } from './padCoverDrag';
import { bindPadRimDrags } from './padRimDrags';
import { bindPageDrags } from './pageDrags';
import { bindRibbonDrag } from './ribbonDrag';

/**
 * Binds pointer drag gestures for closed/open covers, chapter tabs, page corners/edges, silk bookmark ribbon, and 3D pad flips.
 * @param opts - Container refs, current state, chapter metadata, and state-transition callbacks.
 * @returns Cleanup function removing pointerdown listeners.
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
     * Puts a pointer-down handler on an element and remembers how to take it off.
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
    // The order is the order of the listeners, so it stays as it is.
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
