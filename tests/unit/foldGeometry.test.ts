import { describe, expect, it } from 'vitest';
import {
    clampToCircle,
    clipHalfPlane,
    pcHalfPageSheets,
    pcHalfPageStackShadow,
    toClipPath,
} from '../../web/src/foldGeometry';

const page: [number, number][] = [
    [0, 0],
    [100, 0],
    [100, 50],
    [0, 50],
];

/**
 * Measures how much of a page is left after a fold.
 * @param corners - Corners in order.
 * @returns Its area.
 */
const area = (corners: [number, number][]) =>
    Math.abs(
        corners.reduce((sum, [x, y], index) => {
            const [nextX, nextY] = corners[(index + 1) % corners.length];
            return sum + x * nextY - nextX * y;
        }, 0),
    ) / 2;

describe('clipHalfPlane', () => {
    // Test Description: a fold keeps the asked side.
    it('cuts a page at the crease', () => {
        const left = clipHalfPlane(page, 1, 0, 30, true);
        const right = clipHalfPlane(page, 1, 0, 30, false);

        expect(area(left)).toBeCloseTo(30 * 50);
        expect(Math.max(...left.map(([x]) => x))).toBeCloseTo(30);
        expect(area(right)).toBeCloseTo(70 * 50);
        expect(Math.min(...right.map(([x]) => x))).toBeCloseTo(30);
    });

    // Test Description: a slanted fold takes off one corner, so the page has five corners left.
    it('takes a corner off', () => {
        const slant = Math.SQRT1_2;
        const rest = clipHalfPlane(page, slant, slant, 130 * slant, true);

        expect(rest).toHaveLength(5);
        expect(area(rest)).toBeCloseTo(100 * 50 - 200);
        const crease = rest.filter(([x, y]) => Math.abs(x + y - 130) < 1e-6);
        expect(crease.map(([x, y]) => [Math.round(x), Math.round(y)])).toEqual([
            [100, 30],
            [80, 50],
        ]);
    });

    // Test Description: a crease beside the page keeps all of it or nothing.
    it('keeps the whole page or nothing when the crease is beside it', () => {
        expect(area(clipHalfPlane(page, 1, 0, 200, true))).toBeCloseTo(100 * 50);
        expect(clipHalfPlane(page, 1, 0, 200, false)).toEqual([]);
        expect(clipHalfPlane([], 1, 0, 30, true)).toEqual([]);
    });
});

describe('toClipPath', () => {
    // Test Description: the corners are written as CSS, counted from the element that is cut.
    it('writes the corners from the given origin', () => {
        expect(toClipPath(page, 10, 5)).toBe('polygon(-10.0px -5.0px, 90.0px -5.0px, 90.0px 45.0px, -10.0px 45.0px)');
        expect(toClipPath(page.slice(0, 3))).toBe('polygon(0.0px 0.0px, 100.0px 0.0px, 100.0px 50.0px)');
    });

    // Test Description: with fewer than three corners there is nothing to show.
    it('hides everything when no page is left', () => {
        expect(toClipPath(page.slice(0, 2))).toBe('polygon(0 0, 0 0, 0 0)');
    });
});

describe('clampToCircle', () => {
    // Test Description: a corner stays in reach of the spine.
    it('pulls a point back to the edge of the circle', () => {
        expect(clampToCircle(30, 40, 0, 0, 25)).toEqual([15, 20]);
        expect(clampToCircle(130, 240, 100, 200, 25)).toEqual([115, 220]);
        expect(clampToCircle(3, 4, 0, 0, 25)).toEqual([3, 4]);
        expect(clampToCircle(7, 7, 7, 7, 0)).toEqual([7, 7]);
    });
});

describe('pcHalfPageStackShadow', () => {
    // Test Description: the stack on each side has one edge for each chapter that lies there.
    it('draws one edge for each chapter on that side', () => {
        /**
         * Counts the edges drawn for one side.
         * @param side - Which side of the book.
         * @param idx - Chapter that is open.
         * @returns How many.
         */
        const sheets = (side: 'left' | 'right', idx: number) =>
            pcHalfPageStackShadow(side, idx, 5).split('var(--page-edge)').length - 1;

        expect(pcHalfPageStackShadow('left', 0, 5)).toBe('none');
        expect(pcHalfPageStackShadow('right', 4, 5)).toBe('none');
        expect([sheets('left', 1), sheets('right', 1)]).toEqual([1, 3]);
        expect(pcHalfPageStackShadow('left', 1, 5)).toBe(
            '-2px 2px 0 0 var(--page-edge), -3px 3px 0 0 var(--page-edge-line)',
        );
        expect(pcHalfPageStackShadow('right', 3, 5)).toBe(
            '2px 2px 0 0 var(--page-edge), 3px 3px 0 0 var(--page-edge-line)',
        );
    });

    // Test Description: a thick book shares a few edges out by where it lies open.
    it('caps the edges of a thick book', () => {
        /**
         * Counts the edges drawn for one side.
         * @param side - Which side of the book.
         * @param idx - Spread that is open.
         * @returns How many.
         */
        const sheets = (side: 'left' | 'right', idx: number) =>
            pcHalfPageStackShadow(side, idx, 21).split('var(--page-edge)').length - 1;

        expect([sheets('left', 0), sheets('left', 1), sheets('left', 10), sheets('left', 20)]).toEqual([0, 1, 2, 4]);
        expect([sheets('right', 0), sheets('right', 20)]).toEqual([4, 0]);
        // Two pages on a side show two edges, however thick the rest of the book is.
        expect(sheets('left', 2)).toBe(2);
    });

    // Test Description: sharing starts only once a side could hold more edges than are drawn.
    it('shares edges out once the book has six spreads', () => {
        /**
         * Counts the edges drawn on the left.
         * @param idx - Spread that is open.
         * @param total - Number of spreads.
         * @returns How many.
         */
        const sheets = (idx: number, total: number) =>
            pcHalfPageStackShadow('left', idx, total).split('var(--page-edge)').length - 1;

        expect([sheets(1, 3), sheets(2, 4), sheets(4, 6), sheets(5, 6)]).toEqual([1, 2, 3, 4]);
    });
});

describe('pcHalfPageSheets', () => {
    it('counts the edges under one side', () => {
        expect(pcHalfPageSheets('left', 0, 5)).toBe(0);
        expect(pcHalfPageSheets('left', 1, 5)).toBe(1);
        expect(pcHalfPageSheets('right', 1, 5)).toBe(3);
    });
});
