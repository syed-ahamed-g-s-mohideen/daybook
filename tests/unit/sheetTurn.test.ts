import { describe, expect, it } from 'vitest';
import {
    freeEdge,
    leafProgress,
    type Motion,
    shadeAt,
    stepSpring,
    stripAngles,
    willTurn,
} from '../../web/src/utils/sheetTurn';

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

describe('stripAngles', () => {
    // Test Description: the sheet lies flat on the page before the turn and after it.
    it('is flat at both ends', () => {
        expect(stripAngles(0, 4)).toEqual([0, 0, 0, 0]);
        expect(stripAngles(1, 4)).toEqual([180, 180, 180, 180]);
    });

    // Test Description: halfway, the free edge hangs behind the spine side, so the paper is bent.
    it('bends in the middle of a turn', () => {
        const angles = stripAngles(0.5, 10);

        expect(angles[0] - angles[9]).toBeGreaterThan(30);
        expect(angles).toEqual([...angles].sort((first, second) => second - first));
    });

    // Test Description: a pointer pulled too far cannot push the sheet through the book.
    it('stays between the two pages', () => {
        for (const progress of [-1, 0.02, 0.98, 2]) {
            for (const angle of stripAngles(progress, 8)) {
                expect(angle).toBeGreaterThanOrEqual(0);
                expect(angle).toBeLessThanOrEqual(180);
            }
        }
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

describe('freeEdge', () => {
    // Test Description: the outer edge starts a page width from the spine and lands a page width past it.
    it('crosses from one side of the spine to the other', () => {
        expect(freeEdge(stripAngles(0, 5), 100)).toBeCloseTo(500);
        expect(freeEdge(stripAngles(1, 5), 100)).toBeCloseTo(-500);
    });
});

describe('shadeAt', () => {
    // Test Description: flat paper has no shade and upright paper has the most.
    it('darkens paper that stands up', () => {
        expect(shadeAt(0)).toBe(0);
        expect(shadeAt(180)).toBeCloseTo(0);
        expect(shadeAt(90)).toBeGreaterThan(shadeAt(45));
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
