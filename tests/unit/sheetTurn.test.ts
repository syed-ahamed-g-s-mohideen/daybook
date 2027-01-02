import { describe, expect, it } from 'vitest';
import { leafProgress, type Motion, paperRow, rowProgress, stepSpring, willTurn } from '../../web/src/utils/sheetTurn';

/**
 * Runs a spring for a time in equal frames.
 * @param frames - Number of frames.
 * @param seconds - Length of each.
 * @returns Where the spring is at the end.
 */
function runSpring(frames: number, seconds: number): Motion {
    let motion: Motion = { position: 0, velocity: 0 };
    for (let frame = 0; frame < frames; frame++) motion = stepSpring(motion, 1, 11, seconds);
    return motion;
}

describe('stepSpring', () => {
    // Test Description: a fast screen and a slow one show the turn at the same place after the same time.
    it('does not depend on how often the screen draws', () => {
        expect(runSpring(36, 1 / 120).position).toBeCloseTo(runSpring(9, 1 / 30).position, 6);
    });

    // Test Description: the sheet settles where it was sent and never swings past it.
    it('arrives without overshooting', () => {
        const positions = Array.from({ length: 90 }, (_, frame) => runSpring(frame, 1 / 60).position);

        expect(Math.max(...positions)).toBeLessThanOrEqual(1);
        expect(positions.at(-1)).toBeCloseTo(1, 3);
        expect(positions).toEqual([...positions].sort((first, second) => first - second));
    });
});

describe('rowProgress', () => {
    // Test Description: the corner that is taken hold of is ahead of the far one while the page is up.
    it('sends the held corner first', () => {
        expect(rowProgress(0.5, 1)).toBeGreaterThan(0.5);
        expect(rowProgress(0.5, 0)).toBeLessThan(0.5);
        expect(rowProgress(0.5, 0.5)).toBeCloseTo(0.5);
    });

    // Test Description: the page lies square before it is lifted and after it is put down.
    it('is square at both ends', () => {
        for (const down of [0, 0.5, 1]) {
            expect(rowProgress(0, down)).toBe(0);
            expect(rowProgress(1, down)).toBeCloseTo(1);
        }
    });

    // Test Description: a pointer pulled too far cannot turn a page further than flat.
    it('stays between the two sides', () => {
        expect(rowProgress(-1, 1)).toBe(0);
        expect(rowProgress(2, 0)).toBeCloseTo(1);
    });
});

describe('paperRow', () => {
    // Test Description: a page that is not turning lies flat, on its own side and then on the other.
    it('lies flat on either side', () => {
        const [start, end] = [paperRow(0, 400, 20).at(-1)!, paperRow(1, 400, 20).at(-1)!];

        expect(start[0]).toBeCloseTo(400);
        expect(start[1]).toBeCloseTo(0);
        expect(end[0]).toBeCloseTo(-400);
        expect(end[1]).toBeCloseTo(0);
    });

    // Test Description: paper bends and does not stretch.
    it('keeps its length however it bends', () => {
        const joints = paperRow(0.5, 400, 20);
        const length = joints
            .slice(1)
            .reduce((sum, [across, up], i) => sum + Math.hypot(across - joints[i][0], up - joints[i][1]), 0);

        expect(length).toBeCloseTo(400);
    });

    // Test Description: halfway over, the free edge hangs back behind the spine, so that the sheet is seen curved.
    it('trails its free edge', () => {
        const joints = paperRow(0.5, 400, 20);

        expect(joints.at(-1)![2]).toBeLessThan(joints[1][2]);
        expect(joints.at(-1)![0]).toBeGreaterThan(0);
    });
});

describe('leafProgress', () => {
    // Test Description: leaves pulled together open like a fan, the one on top ahead, and close again.
    it('fans a bundle open only during the turn', () => {
        const middle = [0, 1, 2].map((leaf) => leafProgress(0.5, leaf, 3));

        expect(middle[0]).toBeGreaterThan(middle[1]);
        expect(middle[1]).toBeGreaterThan(middle[2]);
        for (const leaf of [0, 1, 2]) {
            expect(leafProgress(0, leaf, 3)).toBe(0);
            expect(leafProgress(1, leaf, 3)).toBeCloseTo(1);
        }
    });

    // Test Description: a single leaf follows the pointer as it is.
    it('leaves a single leaf alone', () => {
        expect(leafProgress(0.4, 0, 1)).toBeCloseTo(0.4);
    });
});

describe('willTurn', () => {
    // Test Description: a flick turns the page, a flick back keeps it, else the distance decides.
    it('reads the flick before the distance', () => {
        expect(willTurn({ position: 0.05, velocity: 1 })).toBe(true);
        expect(willTurn({ position: 0.6, velocity: -1 })).toBe(false);
        expect(willTurn({ position: 0.3, velocity: 0 })).toBe(true);
        expect(willTurn({ position: 0.1, velocity: 0 })).toBe(false);
    });
});
