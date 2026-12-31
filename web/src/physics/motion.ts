/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

let activeTurnCleanup: (() => void) | null = null;

/**
 * Finishes any running transition.
 */
export function flushActiveTurnCleanup(): void {
    if (activeTurnCleanup) {
        const fn = activeTurnCleanup;
        activeTurnCleanup = null;
        fn();
    }
}

/**
 * Registers a cleanup that runs once.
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
 * @returns Whether to skip animation.
 */
export function prefersReducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Eases a value over time.
 * @param fromVal - Initial value.
 * @param toVal - Target value.
 * @param durationMs - Animation duration in milliseconds.
 * @param checkToken - Claim check.
 * @param onStep - Takes each value.
 * @param onDone - Callback invoked once complete.
 * @param onCancel - Runs if superseded.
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
 * Where a released page ends up.
 * @param page - Page size and corner.
 * @param page.W - Its width.
 * @param page.H - Its height.
 * @param page.cx - Where the corner rests across.
 * @param page.cy - Where the corner rests down.
 * @param curPt - Where the corner is now.
 * @param isPc - Whether the book is the two-page one.
 * @param forward - Whether the turn goes on in the book.
 * @param vx - Pointer speed, px per ms.
 * @returns Outcome and path.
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
