import { describe, expect, it } from 'vitest';
import {
    BLOCK_MARGIN,
    blockImage,
    DEEPEST,
    DOT_GAP,
    dotPlaces,
    fieldImage,
    pageDepth,
    pageOutline,
    ruleImage,
    sitOn,
} from '../../web/src/utils/pageCurve';

/**
 * Reads the drawing back out of a url() value.
 * @param image - The value.
 * @returns The markup.
 */
const drawn = (image: string): string => decodeURIComponent(image.replace(/^url\("data:image\/svg\+xml,|"\)$/g, ''));

describe('pageDepth', () => {
    it('falls into the spine, crests, dips and lifts at the outer edge', () => {
        expect(pageDepth(0)).toBe(DEEPEST);
        expect(pageDepth(0.2)).toBe(0);
        expect(pageDepth(0.8)).toBeCloseTo(6.5);
        expect(pageDepth(1)).toBeCloseTo(4);
    });

    it('stays on the page', () => {
        expect(pageDepth(-1)).toBe(DEEPEST);
        expect(pageDepth(2)).toBeCloseTo(4);
    });

    it('has no step anywhere', () => {
        for (let t = 0; t < 1; t += 0.005) {
            expect(Math.abs(pageDepth(t + 0.005) - pageDepth(t))).toBeLessThan(1.1);
        }
    });
});

describe('pageOutline', () => {
    it('mirrors the two sides', () => {
        expect(pageOutline('right').startsWith(`polygon(0% ${DEEPEST.toFixed(2)}px`)).toBe(true);
        expect(pageOutline('left')).toContain(`100% ${DEEPEST.toFixed(2)}px`);
    });

    it('rounds the outer corner', () => {
        expect(pageOutline('right')).toContain(`100% ${(pageDepth(1) + 5).toFixed(2)}px`);
    });
});

describe('sitOn', () => {
    it('lowers and slants what lies on a slope, opposite ways on the two sides', () => {
        const right = sitOn('right', 40, 40, 600);
        const left = sitOn('left', 520, 40, 600);
        expect(right.drop).toBeCloseTo(left.drop);
        expect(right.slant).toBeLessThan(0);
        expect(left.slant).toBeCloseTo(-right.slant);
    });

    it('never slants far, and not at all without a width', () => {
        expect(sitOn('right', 0, 20, 600).slant).toBe(-4);
        expect(sitOn('left', 580, 20, 600).slant).toBe(4);
        expect(sitOn('right', 0, 0, 600).slant).toBe(0);
    });
});

describe('the drawings', () => {
    it('rules a line under what lies on the page', () => {
        expect(drawn(ruleImage('right', 0, 100, 100, 'red'))).toContain(`0.0,${(DEEPEST + 0.5).toFixed(2)}`);
        expect(drawn(ruleImage('left', 0, 100, 100, 'red'))).toContain(`100.0,${(DEEPEST + 0.5).toFixed(2)}`);
    });

    it('draws under something moved to the curve only what the move leaves over', () => {
        const seat = sitOn('right', 300, 100, 600);
        const markup = drawn(ruleImage('right', 300, 100, 600, 'red', seat));
        const points = [...markup.match(/points="([^"]+)"/)![1].split(' ')].map((point) =>
            point.split(',').map(Number),
        );

        expect(points).toHaveLength(61);
        for (const [x, y] of points) {
            const drawnAt = y - 0.5 - DEEPEST + seat.drop + (x - 50) * Math.tan((seat.slant * Math.PI) / 180);
            expect(drawnAt).toBeCloseTo(pageDepth((300 + x) / 600), 1);
        }
    });

    it('keeps every dot inside its row', () => {
        const dots = dotPlaces('right', 90);
        expect(dots).toHaveLength(15);
        // Of the three copies of a dot, the middle one lies in the row.
        const middle = dots.filter((_, index) => index % 3 === 1);
        expect(middle.every(({ y }) => y >= 0 && y < DOT_GAP)).toBe(true);
    });

    it('draws as many page edges as asked, wider than the page', () => {
        const markup = drawn(blockImage('left', 200, 300, 3, '#eee', '#ccc'));
        expect(markup.match(/<polygon[^>]*stroke=/g)).toHaveLength(3);
        expect(markup.match(/<polygon[^>]*opacity=/g)).toHaveLength(3); // the soft shadow below them
        expect(markup).toContain(`width="${200 + BLOCK_MARGIN}" height="${300 + BLOCK_MARGIN}"`);
        expect(drawn(blockImage('right', 200, 300, 1, '#eee', '#ccc'))).toContain('<polygon');
        expect(drawn(blockImage('right', 200, 300, 0, '#eee', '#ccc'))).not.toContain('<polygon');
    });

    it('keeps a written line inside its height', () => {
        const markup = drawn(fieldImage('right', 0, 600, 600, 32, '#000'));
        const heights = [...markup.matchAll(/,([\d.]+)/g)].map(([, y]) => Number(y));
        expect(Math.max(...heights)).toBeLessThanOrEqual(31.5);
        expect(Math.min(...heights)).toBeGreaterThanOrEqual(24);
    });
});
