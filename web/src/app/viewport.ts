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
