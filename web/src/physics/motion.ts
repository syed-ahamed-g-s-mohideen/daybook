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
    /**
     * Runs the cleanup the first time only.
     */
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
    /**
     * Draws one frame, or stops when another transition has taken over.
     * @param now - Time of the frame.
     */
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

/**
 * Where a page that was let go of ends up, and whether that finishes its turn. A computer folds the page sideways,
 * and the pad rolls it over its top edge.
 * @param page - Width, height and the resting corner of the page.
 * @param page.W - Its width.
 * @param page.H - Its height.
 * @param page.cx - Where the corner rests across.
 * @param page.cy - Where the corner rests down.
 * @param curPt - Where the corner is now.
 * @param isPc - Whether the book is the two-page one.
 * @param forward - Whether the turn goes on in the book.
 * @param vx - Speed of the pointer across, in pixels for each millisecond.
 * @returns Whether the turn is made, the end of the path and the point that bends it.
 */
export function releasePath(
    page: { W: number; H: number; cx: number; cy: number },
    curPt: [number, number],
    isPc: boolean,
    forward: boolean,
    vx: number,
): { commit: boolean; endPt: [number, number]; ctrlPt: [number, number] } {
    const { W, H, cx, cy } = page;
    let commit: boolean;
    let endPt: [number, number];
    let ctrlPt: [number, number];
    if (isPc) {
        const progress = forward ? (W - curPt[0]) / W : curPt[0] / W;
        const flick = forward ? -vx : vx;
        commit = progress > 0.15 || flick > 0.25;
        const destX = commit ? (forward ? 0 : W) : cx;
        endPt = [destX, cy];
        ctrlPt = [(curPt[0] + destX) / 2, (curPt[1] + cy) / 2];
    } else if (forward) {
        const progress = Math.max(0, (H - curPt[1]) / (H * 1.95));
        commit = progress > 0.2;
        endPt = commit ? [W * 0.5, -H * 1.02] : [W * 0.5, H];
        ctrlPt = [W * 0.5, (curPt[1] + endPt[1]) / 2];
    } else {
        const progress = Math.max(0, (curPt[1] + H * 0.95) / (H * 1.95));
        commit = progress > 0.2;
        endPt = commit ? [W * 0.5, H] : [W * 0.5, -H * 1.02];
        ctrlPt = [W * 0.5, (curPt[1] + endPt[1]) / 2];
    }
    return { commit, endPt, ctrlPt };
}
