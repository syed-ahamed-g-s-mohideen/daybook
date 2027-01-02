import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { animateScalar } from '../../../web/src/physics/motion';

describe('motion', () => {
    let clock = 0;
    let frames: FrameRequestCallback[] = [];

    beforeEach(() => {
        clock = 0;
        frames = [];
        vi.spyOn(performance, 'now').mockImplementation(() => clock);
        vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame));
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    /**
     * Moves from 0 to 1 over 700 ms.
     * @returns Draws a frame that long after the one before, and tells where the value is.
     */
    const move = () => {
        let value = 0;
        animateScalar(
            0,
            1,
            700,
            () => true,
            (next) => (value = next),
            () => {},
        );

        return (afterMs: number) => {
            clock += afterMs;
            frames.shift()?.(clock);

            return value;
        };
    };

    // Test Description: a frame that took long does not carry the movement past what was never drawn.
    it('holds a movement where it is through a stall', () => {
        const frame = move();

        expect(frame(500)).toBeLessThan(0.2);
        expect(frame(2000)).toBeLessThan(0.5);
    });

    // Test Description: on a device that draws every frame slowly, a movement takes at most half a second longer.
    it('lets a slow device take little longer', () => {
        const frame = move();
        const values = Array.from({ length: 12 }, () => frame(100));

        expect(values.at(-1)).toBe(1);
    });
});
