/**
 * Where a turning value is and how fast it is moving.
 */
export type Motion = {
    position: number;
    velocity: number;
};

/**
 * How high the corner of a page is lifted halfway over, as a share of the page's height.
 */
const LIFT = 0.1;

/**
 * Moves a value towards its target on a critically damped spring. The result depends on the time that passed and
 * not on how often the screen draws.
 * @param motion - Position and velocity before the step.
 * @param target - Where the value is going.
 * @param stiffness - How quickly it gets there, in radians per second.
 * @param seconds - Time that passed.
 * @returns Position and velocity after the step.
 */
export function stepSpring(motion: Motion, target: number, stiffness: number, seconds: number): Motion {
    const offset = motion.position - target;
    const push = (motion.velocity + stiffness * offset) * seconds;
    const decay = Math.exp(-stiffness * seconds);
    return {
        position: target + (offset + push) * decay,
        velocity: (motion.velocity - stiffness * push) * decay,
    };
}

/**
 * Most leaves that a far turn takes with it.
 */
const MOST_LEAVES = 5;

/**
 * Number of leaves that turn between two spreads.
 * @param from - Spread before.
 * @param to - Spread after.
 * @returns From 1 to 5.
 */
export function bundleSize(from: number, to: number): number {
    return Math.max(1, Math.min(MOST_LEAVES, Math.abs(to - from)));
}

/**
 * Which leaf of a bundle carries the tab of a chapter.
 * @param start - First spread of the chapter, between the two ends of the turn.
 * @param from - Spread before.
 * @param to - Spread after.
 * @returns The leaf, counted from the one on top.
 */
export function bundleLeaf(start: number, from: number, to: number): number {
    const offset = to > from ? start - from : from - 1 - start;
    return Math.floor((offset * bundleSize(from, to)) / Math.abs(to - from));
}

/**
 * How far one leaf of a bundle has turned. The bundle fans open in the middle of a turn: the leaf on top runs ahead
 * and the one underneath hangs back, and they close up again at both ends.
 * @param progress - Progress of the whole bundle.
 * @param leaf - Which leaf, counted from the one on top.
 * @param leaves - Number of leaves in the bundle.
 * @returns Progress of that leaf.
 */
export function leafProgress(progress: number, leaf: number, leaves: number): number {
    const turned = Math.max(0, Math.min(1, progress));
    const lead = (leaves - 1) / 2 - leaf;
    return Math.max(0, Math.min(1, turned + 0.055 * lead * Math.sin(Math.PI * turned)));
}

/**
 * Where the corner of a turning page is held, from the top left of the open book. It starts at the outer foot of
 * the page, rises on the way over and comes down at the outer foot of the other page.
 * @param progress - 0 before the turn, 1 once the page has landed.
 * @param forward - Whether the page goes on in the book.
 * @param width - Width of both pages together.
 * @param height - Height of a page.
 * @returns The point.
 */
export function foldCorner(
    progress: number,
    forward: boolean,
    width: number,
    height: number,
): { x: number; y: number } {
    const turned = Math.max(0, Math.min(1, progress));
    const along = forward ? 1 - turned : turned;
    return {
        x: Math.max(1, Math.min(width - 1, along * width)),
        y: height - 1 - Math.sin(Math.PI * turned) * height * LIFT,
    };
}

/**
 * Where the tabs of a turning page stand: on the outer side of its free edge, seen fully only while the page is near
 * flat.
 * @param progress - Progress of the page.
 * @param forward - Which way it goes.
 * @param width - Width of both pages together.
 * @param tabWidth - Width of a tab.
 * @returns Left edge of the tabs, which face of the page is up, and how strongly they show.
 */
export function tabPlace(
    progress: number,
    forward: boolean,
    width: number,
    tabWidth: number,
): { left: number; face: 'front' | 'back'; opacity: number } {
    const turned = Math.max(0, Math.min(1, progress));
    const face = turned < 0.5 ? 'front' : 'back';
    const edge = (forward ? 1 - turned : turned) * width;
    const isRightOfEdge = forward === (face === 'front');
    return { left: isRightOfEdge ? edge : edge - tabWidth, face, opacity: Math.abs(1 - 2 * turned) };
}

/**
 * How high a leaf of a bundle lies: the top one is nearest to the reader before the turn and farthest after it.
 * @param progress - Progress of the bundle.
 * @param leaf - Which leaf, counted from the one on top.
 * @param leaves - Number of leaves.
 * @returns A stacking order, higher is nearer.
 */
export function leafOrder(progress: number, leaf: number, leaves: number): number {
    return progress < 0.5 ? leaves - leaf : leaf + 1;
}

/**
 * Whether a sheet that is let go goes on to the next page. A flick decides it, else how far the sheet has come.
 * @param motion - Progress of the turn and its speed per second.
 * @returns True to finish the turn, false to lay the sheet back.
 */
export function willTurn(motion: Motion): boolean {
    if (motion.velocity > 0.7) return true;
    return motion.velocity > -0.5 && motion.position > 0.18;
}
