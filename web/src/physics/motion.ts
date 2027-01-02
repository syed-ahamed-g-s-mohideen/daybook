import type { PcSheet } from './pcSheet';
import { type Motion, stepSpring, willTurn } from '../utils/sheetTurn';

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

/* What a frame takes beyond two of a screen is a stall, not counted until so much has been held in one movement. */
const FRAME_MS = 34;
const HELD_MS = 500;
/* No one frame moves further than this. */
const STEP_MS = 100;

/**
 * Eases a value over time. A stall, as while something is painted for the first time, holds the value where it is
 * instead of skipping over it. Past half a second of that, time counts in full, so a slow device takes little longer.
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
    let last = performance.now();
    let elapsed = 0;
    let held = 0;
    /**
     * Draws one frame, or stops when another transition has taken over.
     * @param now - Time of the frame.
     */
    const tick = (now: number) => {
        if (!checkToken()) {
            onCancel?.();
            return;
        }
        const passed = Math.max(0, now - last);
        const skipped = Math.min(HELD_MS - held, Math.max(0, passed - FRAME_MS));
        held += skipped;
        elapsed += Math.min(STEP_MS, passed - skipped);
        last = now;
        const raw = Math.min(1, elapsed / Math.max(1, durationMs));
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
 * Where a released sheet of the pad ends up.
 * @param page - Page size.
 * @param page.W - Its width.
 * @param page.H - Its height.
 * @param curPt - Where the corner is now.
 * @param forward - Whether the turn goes on in the book.
 * @returns Outcome and path.
 */
export function releasePath(
    page: { W: number; H: number },
    curPt: [number, number],
    forward: boolean,
): { commit: boolean; endPt: [number, number]; ctrlPt: [number, number] } {
    const { W, H } = page;
    const progress = forward ? (H - curPt[1]) / (H * 1.95) : (curPt[1] + H * 0.95) / (H * 1.95);
    const commit = progress > 0.2;
    const [on, back] = forward ? [-H * 1.02, H] : [H, -H * 1.02];
    const endPt: [number, number] = [W * 0.5, commit ? on : back];
    return { commit, endPt, ctrlPt: [W * 0.5, (curPt[1] + endPt[1]) / 2] };
}

/**
 * Turns a sheet on its spring until it gets where it is going.
 * @param sheet - The sheet to turn.
 * @param opts - The move.
 * @param opts.from - Where it starts.
 * @param opts.to - Where it goes.
 * @param opts.stiffness - How stiff the spring is.
 * @param opts.checkToken - Guard of this turn.
 * @param opts.onDone - Runs on arrival.
 */
export function springSheet(
    sheet: PcSheet,
    opts: { from: Motion; to: number; stiffness: number; checkToken: () => boolean; onDone: () => void },
): void {
    const { to, stiffness, checkToken, onDone } = opts;
    if (prefersReducedMotion()) {
        onDone();
        return;
    }
    let motion = opts.from;
    let last = 0;
    /**
     * Draws one frame of the move.
     * @param now - Frame time.
     */
    const tick = (now: number) => {
        if (!checkToken()) return;
        motion = stepSpring(motion, to, stiffness, Math.max(0, Math.min(0.05, (now - last) / 1000)));
        last = now;
        const arrived = Math.abs(motion.position - to) < 0.004;
        sheet.turnTo(arrived ? to : motion.position);
        if (!arrived) requestAnimationFrame(tick);
        else
            requestAnimationFrame(() => {
                if (checkToken()) onDone();
            });
    };
    sheet.turnTo(motion.position);
    // The move starts once the sheet can be seen, or nothing of its start would be.
    void sheet.ready.then(() => {
        last = performance.now();
        requestAnimationFrame(tick);
    });
}

/**
 * Lets a sheet follow a pointer and settle when it is let go.
 * @param sheet - The sheet that is held.
 * @param checkToken - Guard of this turn.
 * @returns What moves the sheet and what lets it go. Letting go reports whether the page turns.
 */
export function holdSheet(sheet: PcSheet, checkToken: () => boolean) {
    let motion: Motion = { position: 0, velocity: 0 };
    let target = 0;
    let frame = 0;
    let last = 0;

    /**
     * Draws one frame behind the pointer.
     * @param now - Frame time.
     */
    const follow = (now: number) => {
        frame = 0;
        if (!checkToken()) return;
        motion = stepSpring(motion, target, 34, Math.max(0, Math.min(0.05, (now - last) / 1000)));
        last = now;
        sheet.turnTo(motion.position);
        if (Math.abs(motion.position - target) > 0.001) frame = requestAnimationFrame(follow);
    };

    return {
        /**
         * Follows the pointer.
         * @param progress - 0 to 1.
         */
        move: (progress: number) => {
            target = Math.max(0, Math.min(1, progress));
            if (!frame) {
                last = performance.now();
                frame = requestAnimationFrame(follow);
            }
        },
        /**
         * Lets the sheet go.
         * @param onSettle - Makes what runs once it rests.
         */
        release: (onSettle: (turns: boolean) => () => void) => {
            cancelAnimationFrame(frame);
            frame = 0;
            // Where the pointer left it decides, not where the sheet that trails it has got to. A sheet still on its way
            // to where the pointer was before it came back has no momentum to count.
            const isFollowing = Math.sign(target - motion.position) === Math.sign(motion.velocity);
            const turns = willTurn({ position: target, velocity: isFollowing ? motion.velocity : 0 });
            const settle = onSettle(turns);
            springSheet(sheet, {
                from: motion,
                to: turns ? 1 : 0,
                stiffness: 8,
                checkToken,
                onDone: settle,
            });
        },
    };
}
