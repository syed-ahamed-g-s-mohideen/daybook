/**
 * Most page edges drawn beside one half.
 */
const MOST_EDGES = 4;

/**
 * Counts the page edges that show under one side of the book.
 * @param side - Which side of the book.
 * @param activeIdx - Open spread.
 * @param total - Number of spreads.
 * @returns How many.
 */
export function pcHalfPageSheets(side: 'left' | 'right', activeIdx: number, total: number): number {
    const beyond = side === 'left' ? Math.max(0, activeIdx) : Math.max(0, total - 1 - activeIdx);
    // A single edge is hard to see, so a side that holds two pages or more draws at least two.
    const share = Math.max(Math.min(beyond, 2), Math.round((MOST_EDGES * beyond) / Math.max(1, total - 1)));
    return total - 1 > MOST_EDGES && beyond > 0 ? share : beyond;
}

/**
 * Clips a polygon against a half-plane.
 * @param poly - Input polygon vertices.
 * @param nx - Unit normal X.
 * @param ny - Unit normal Y.
 * @param d - Signed offset of the fold crease line.
 * @param keepLe - Which side stays.
 * @returns Clipped polygon vertices.
 */
export function clipHalfPlane(
    poly: [number, number][],
    nx: number,
    ny: number,
    d: number,
    keepLe: boolean,
): [number, number][] {
    const out: [number, number][] = [];
    const count = poly.length;
    /**
     * Signed distance of a point from the line, by its side.
     * @param root0 - The point.
     * @param root0."0" - Across.
     * @param root0."1" - Down.
     * @returns Signed distance.
     */
    const evalPt = ([x, y]: [number, number]) => nx * x + ny * y - d;
    /**
     * Whether a point is kept.
     * @param val - The signed distance.
     * @returns True when the point stays.
     */
    const inside = (val: number) => (keepLe ? val <= 1e-4 : val >= -1e-4);

    for (let index = 0; index < count; index++) {
        const a = poly[index];
        const b = poly[(index + 1) % count];
        const da = evalPt(a);
        const db = evalPt(b);
        const ina = inside(da);
        const inb = inside(db);
        if (ina && inb) {
            out.push(b);
        } else if (ina && !inb) {
            const t = da / (da - db);
            out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
        } else if (!ina && inb) {
            const t = da / (da - db);
            out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
            out.push(b);
        }
    }
    return out;
}

/**
 * Writes a polygon as a CSS clip-path.
 * @param poly - Polygon vertices.
 * @param ox - Origin X offset.
 * @param oy - Origin Y offset.
 * @returns CSS polygon() string.
 */
export function toClipPath(poly: [number, number][], ox = 0, oy = 0): string {
    if (poly.length < 3) return 'polygon(0 0, 0 0, 0 0)';
    return `polygon(${poly.map(([x, y]) => `${(x - ox).toFixed(1)}px ${(y - oy).toFixed(1)}px`).join(', ')})`;
}

/**
 * Keeps a point within a circle.
 * @param px - Candidate X.
 * @param py - Candidate Y.
 * @param cx - Circle center X.
 * @param cy - Circle center Y.
 * @param r - Maximum radius.
 * @returns Clamped [x, y] point.
 */
export function clampToCircle(px: number, py: number, cx: number, cy: number, r: number): [number, number] {
    const dx = px - cx;
    const dy = py - cy;
    const dist = Math.hypot(dx, dy);
    if (dist <= r || dist === 0) return [px, py];
    return [cx + (dx / dist) * r, cy + (dy / dist) * r];
}
