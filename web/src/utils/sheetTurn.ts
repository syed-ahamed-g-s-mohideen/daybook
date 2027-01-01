/**
 * Where a turning value is and how fast it is moving.
 */
export type Motion = {
    position: number;
    velocity: number;
};

/**
 * How far behind the spine side the free edge hangs, in degrees, when the sheet stands upright.
 */
const BEND_DEGREES = 56;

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
 * How far each strip of a turning sheet has swung about the spine, from the spine to the free edge. The sheet
 * arches in the middle of a turn and lies flat at both ends of it.
 * @param progress - 0 before the turn, 1 once the sheet has landed.
 * @param strips - Number of strips the sheet is made of.
 * @returns Angle of each strip in degrees, between 0 and 180.
 */
export function stripAngles(progress: number, strips: number): number[] {
    const turned = Math.max(0, Math.min(1, progress));
    const bend = BEND_DEGREES * Math.sin(Math.PI * turned);
    return Array.from({ length: strips }, (_, index) => {
        const along = (index + 0.5) / strips;
        return Math.max(0, Math.min(180, turned * 180 + bend * (0.5 - along)));
    });
}

/**
 * Where the free edge of the sheet is seen, measured from the spine.
 * @param angles - Angle of each strip in degrees.
 * @param stripWidth - Width of one strip.
 * @returns Distance towards the side the sheet started on. It is negative once the edge has passed the spine.
 */
export function freeEdge(angles: number[], stripWidth: number): number {
    return angles.reduce((edge, angle) => edge + stripWidth * Math.cos((angle * Math.PI) / 180), 0);
}

/**
 * How dark the paper is where it stands at an angle to the reader.
 * @param angle - Angle of the paper in degrees.
 * @returns Opacity of the shade, 0 where the paper lies flat.
 */
export function shadeAt(angle: number): number {
    return 0.2 * Math.sin((angle * Math.PI) / 180);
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
