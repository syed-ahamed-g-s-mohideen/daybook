import type { ModalRequest } from '../modal/types';
import type { ViewportMode } from '../book/types';

/**
 * Says whether a form lets the person choose an account. Without the list it would offer to make a new one, so it opens
 * once the accounts are there.
 * @param request - What was asked for.
 * @returns Whether it waits for the accounts.
 */
export function needsAccounts(request: ModalRequest): boolean {
    return request.type === 'tx' || request.type === 'bill';
}

/**
 * Resolves viewport layout mode from window innerWidth.
 * @returns 'pc' (>= 1024px), 'tablet' (640..1023px), or 'phone' (< 640px).
 */
export function detectViewportMode(): ViewportMode {
    if (window.innerWidth >= 1024) return 'pc';
    return window.innerWidth >= 640 ? 'tablet' : 'phone';
}
