/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { CurlSession } from './types';
import { prefersReducedMotion } from './motion';

/**
 * Animates a 2D corner trajectory along a quadratic Bezier arc.
 * @param session - Active paper curl session.
 * @param startPt - Starting corner [x, y].
 * @param ctrlPt - Quadratic control point [x, y].
 * @param endPt - Destination corner [x, y].
 * @param durationMs - Duration in milliseconds.
 * @param checkToken - Claim check.
 * @param onDone - Completion callback.
 * @param easeMode - Easing curve.
 */
export function animateCornerArc(
    session: CurlSession,
    startPt: [number, number],
    ctrlPt: [number, number],
    endPt: [number, number],
    durationMs: number,
    checkToken: () => boolean,
    onDone: () => void,
    easeMode: 'out' | 'riffle' = 'out',
): void {
    if (prefersReducedMotion()) {
        onDone();
        return;
    }
    // Time counts frame by frame, each no longer than two of a screen, so that a slow first drawing of the paper
    // does not skip the turn it was drawn for.
    let last = performance.now();
    let elapsed = 0;
    /**
     * Draws one frame.
     * @param now - Time of the frame.
     */
    const tick = (now: number) => {
        if (!checkToken()) return;
        elapsed += Math.max(0, Math.min(34, now - last));
        last = now;
        const raw = Math.min(1, elapsed / Math.max(1, durationMs));
        const t = easeMode === 'riffle' ? raw * (2 - raw) : 1 - Math.pow(1 - raw, 3);
        const u = 1 - t;
        const x = u * u * startPt[0] + 2 * u * t * ctrlPt[0] + t * t * endPt[0];
        const y = u * u * startPt[1] + 2 * u * t * ctrlPt[1] + t * t * endPt[1];
        session.update(x, y);
        if (raw < 1) requestAnimationFrame(tick);
        else
            requestAnimationFrame(() => {
                if (checkToken()) onDone();
            });
    };
    session.update(startPt[0], startPt[1]);
    requestAnimationFrame(tick);
}
