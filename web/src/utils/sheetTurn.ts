/**
 * Where a turning value is and how fast it is moving.
 */
export type Motion = {
    position: number;
    velocity: number;
};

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
const MOST_LEAVES = 4;

/**
 * Number of leaves that turn between two spreads.
 * @param from - Spread before.
 * @param to - Spread after.
 * @returns From 1 to 4.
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
 * How far the free edge of a page trails behind its root halfway over, in radians.
 */
const TRAIL = 0.9;

/**
 * How much sooner the foot of a page goes than its head, as a share of the turn.
 */
const CORNER_LEAD = 0.13;

/**
 * Progress of one row of a turning page: the corner that is held runs ahead of the rest.
 * @param progress - Progress of the page.
 * @param down - How far down the page the row is, 0 at the head and 1 at the foot.
 * @param lead - How much sooner the held corner goes, as a share of the turn.
 * @returns Progress of the row.
 */
export function rowProgress(progress: number, down: number, lead = CORNER_LEAD): number {
    const turned = Math.max(0, Math.min(1, progress));
    return Math.max(0, Math.min(1, turned + lead * Math.sin(Math.PI * turned) * (down - 0.5)));
}

/**
 * Angle of the paper above the side it starts on, at a distance from the spine. The root goes first and the free edge
 * trails it, so that the sheet bends while it is up and lies flat at both ends.
 * @param progress - Progress of the row.
 * @param along - Distance from the spine, 0 to 1 of the width.
 * @returns Radians, 0 to pi.
 */
export function paperAngle(progress: number, along: number): number {
    const lift = Math.sin(Math.PI * progress);
    const angle = Math.PI * progress + 0.3 * lift * (1 - along) ** 3 - TRAIL * lift * along ** 1.6;
    return Math.max(0, Math.min(Math.PI, angle));
}

/**
 * The cut through one row of a turning page, from the spine to the free edge. The paper keeps its length however it
 * bends.
 * @param progress - Progress of the row.
 * @param width - Length of the paper.
 * @param columns - Number of pieces it is cut into.
 * @returns For each joint its distance across from the spine, its height and the angle there.
 */
export function paperRow(progress: number, width: number, columns: number): [number, number, number][] {
    const step = width / columns;
    let across = 0;
    let up = 0;
    const joints: [number, number, number][] = [[0, 0, paperAngle(progress, 0)]];
    for (let column = 1; column <= columns; column++) {
        const middle = paperAngle(progress, (column - 0.5) / columns);
        across += Math.cos(middle) * step;
        up += Math.sin(middle) * step;
        joints.push([across, up, paperAngle(progress, column / columns)]);
    }
    return joints;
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
