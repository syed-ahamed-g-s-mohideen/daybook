import { describe, expect, it } from 'vitest';
import {
    foldCorner,
    leafOrder,
    leafProgress,
    type Motion,
    stepSpring,
    tabPlace,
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

describe('foldCorner', () => {
    // Test Description: a page is taken at its outer foot and put down at the outer foot of the other one.
    it('goes from one outer foot to the other', () => {
        expect(foldCorner(0, true, 800, 500)).toEqual({ x: 799, y: 499 });
        expect(foldCorner(1, true, 800, 500).x).toBe(1);
        expect(foldCorner(0, false, 800, 500).x).toBe(1);
        expect(foldCorner(1, false, 800, 500).x).toBe(799);
    });

    // Test Description: halfway the corner is off the foot, so that the page is seen to lift.
    it('lifts the corner on the way', () => {
        const halfway = foldCorner(0.5, true, 800, 500);

        expect(halfway.x).toBe(400);
        expect(halfway.y).toBeLessThan(460);
    });

    // Test Description: a pointer pulled too far cannot take the page out of the book.
    it('stays on the book', () => {
        expect(foldCorner(-1, true, 800, 500)).toEqual(foldCorner(0, true, 800, 500));
        expect(foldCorner(2, false, 800, 500).x).toBe(799);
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

describe('tabPlace', () => {
    // Test Description: the tabs stick out from the free edge, on the side away from the page.
    it('stands on the outer side of the free edge', () => {
        expect(tabPlace(0, true, 800, 34)).toEqual({ left: 800, face: 'front', opacity: 1 });
        expect(tabPlace(1, true, 800, 34)).toEqual({ left: -34, face: 'back', opacity: 1 });
        expect(tabPlace(0, false, 800, 34).left).toBe(-34);
        expect(tabPlace(1, false, 800, 34).left).toBe(800);
    });

    // Test Description: upright paper shows no tab.
    it('fades out halfway over', () => {
        expect(tabPlace(0.5, true, 800, 34).opacity).toBe(0);
    });
});

describe('leafOrder', () => {
    // Test Description: the leaf that was on top is at the bottom once the bundle has gone over.
    it('turns the stack round halfway', () => {
        expect([0, 1, 2].map((leaf) => leafOrder(0.2, leaf, 3))).toEqual([3, 2, 1]);
        expect([0, 1, 2].map((leaf) => leafOrder(0.8, leaf, 3))).toEqual([1, 2, 3]);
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
