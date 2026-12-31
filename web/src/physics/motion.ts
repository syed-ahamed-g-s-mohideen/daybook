/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

let activeTurnCleanup: (() => void) | null = null;

/**
 * Synchronously flushes any in-flight turn/hinge/flip DOM cleanup before starting a new transition.
 */
export function flushActiveTurnCleanup(): void {
    if (activeTurnCleanup) {
        const fn = activeTurnCleanup;
        activeTurnCleanup = null;
        fn();
    }
}

/**
 * Registers an active transition cleanup callback and returns an idempotent wrapper.
 * @param fn - Cleanup function to run once.
 * @returns Idempotent cleanup wrapper.
 */
export function registerTurnCleanup(fn: () => void): () => void {
    let done = false;
    const wrapped = () => {
        if (done) return;
        done = true;
        if (activeTurnCleanup === wrapped) activeTurnCleanup = null;
        fn();
    };
    activeTurnCleanup = wrapped;
    return wrapped;
}

/**
 * Checks whether the user prefers reduced motion.
 * @returns True when animations should complete immediately.
 */
export function prefersReducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Animates a scalar from start to end with cubic ease-out, cancelling cleanly if the token changes.
 * @param fromVal - Initial value.
 * @param toVal - Target value.
 * @param durationMs - Animation duration in milliseconds.
 * @param checkToken - Returns true while this animation remains active.
 * @param onStep - Callback receiving interpolated value each frame.
 * @param onDone - Callback invoked once complete.
 * @param onCancel - Optional callback invoked when superseded by a newer token.
 */
export function animateScalar(
    fromVal: number,
    toVal: number,
    durationMs: number,
    checkToken: () => boolean,
    onStep: (val: number) => void,
    onDone: () => void,
    onCancel?: () => void,
): void {
    if (prefersReducedMotion()) {
        onStep(toVal);
        onDone();
        return;
    }
    const t0 = performance.now();
    const tick = (now: number) => {
        if (!checkToken()) {
            onCancel?.();
            return;
        }
        const raw = Math.min(1, (now - t0) / Math.max(1, durationMs));
        const eased = 1 - Math.pow(1 - raw, 3);
        onStep(fromVal + (toVal - fromVal) * eased);
        if (raw < 1) requestAnimationFrame(tick);
        else
            requestAnimationFrame(() => {
                if (checkToken()) onDone();
                else onCancel?.();
            });
    };
    onStep(fromVal);
    requestAnimationFrame(tick);
}
