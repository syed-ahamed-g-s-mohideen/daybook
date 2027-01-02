import type { ModalRequest } from '../modal/types';
import type { ViewportMode } from '../book/types';

/**
 * Whether a form needs the account list.
 * @param request - What was asked for.
 * @returns Whether it waits for the accounts.
 */
export function needsAccounts(request: ModalRequest): boolean {
    return request.type === 'tx' || request.type === 'bill';
}

/**
 * Resolves viewport layout mode from window innerWidth.
 * @returns The layout for this width.
 */
export function detectViewportMode(): ViewportMode {
    if (window.innerWidth >= 1024) return 'pc';
    return window.innerWidth >= 640 ? 'tablet' : 'phone';
}

// Height of a page of the pad at which its lists were counted.
export const PAD_COUNTED_HEIGHT = 640;

// What stands above and below the page: the rings, the tabs at the foot and the desk around them, which is wider
// on a tablet.
const SURROUND = { phone: 124, tablet: 142 };

/**
 * Makes the page of the pad as tall as the window allows, so that less of a chapter goes overleaf. A phone's
 * browser shows much less than its screen, and there the page is as short as it must be to be seen whole: its foot
 * holds the corner and the tabs that turn it.
 * @returns Its height in pixels.
 */
export function padPageHeight(): number {
    const room = window.innerHeight - SURROUND[window.innerWidth >= 640 ? 'tablet' : 'phone'];
    if (room < PAD_COUNTED_HEIGHT) return Math.max(420, room);
    return Math.max(PAD_COUNTED_HEIGHT, Math.min(960, window.innerHeight - 150));
}
