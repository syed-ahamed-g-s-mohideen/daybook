/**
 * Computes realistic per-half stacked paper edge box-shadow (0 left sheets on Chapter 1, 0 right sheets on Chapter 5).
 * @param side - Left or right half of the open book spread.
 * @param activeIdx - Zero-based active chapter index.
 * @param total - Total number of chapters in the book.
 * @returns CSS box-shadow value for that half-sheet.
 */
export function pcHalfPageStackShadow(side: 'left' | 'right', activeIdx: number, total: number): string {
    const sheets = side === 'left' ? Math.max(0, activeIdx) : Math.max(0, total - 1 - activeIdx);
    const sign = side === 'left' ? -1 : 1;
    const parts: string[] = [];
    for (let index = 1; index <= sheets; index++) {
        const px = index * 2;
        parts.push(
            `${sign * px}px ${px}px 0 0 var(--page-edge)`,
            `${sign * (px + 1)}px ${px + 1}px 0 0 var(--page-edge-line)`,
        );
    }
    return parts.length ? parts.join(', ') : 'none';
}

/**
 * Clips a 2D polygon against a half-plane nx*x + ny*y <= d (or >= d) via Sutherland-Hodgman clipping.
 * @param poly - Input polygon vertices.
 * @param nx - Unit normal X.
 * @param ny - Unit normal Y.
 * @param d - Signed offset of the fold crease line.
 * @param keepLe - Keep <= d side when true, >= d side when false.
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
     * @returns Negative on one side, positive on the other.
     */
    const evalPt = ([x, y]: [number, number]) => nx * x + ny * y - d;
    /**
     * Whether a signed distance lies on the side that is kept, the line included.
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
 * Formats a 2D polygon into a CSS clip-path polygon string relative to an origin offset.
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
 * Clamps a 2D point inside a circle of radius r centered at (cx, cy) to enforce spine binding distance.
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
