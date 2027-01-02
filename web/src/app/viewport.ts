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

/**
 * Makes the page of the pad as tall as the window allows, so that less of a chapter goes overleaf.
 * @returns Its height in pixels.
 */
export function padPageHeight(): number {
    return Math.max(PAD_COUNTED_HEIGHT, Math.min(960, window.innerHeight - 150));
}
