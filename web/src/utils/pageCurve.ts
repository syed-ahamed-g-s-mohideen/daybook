/**
 * The shape of an open page. Its outline, its rules, its dots and what is written on it all take their height from
 * the one curve here, so that they bend together.
 */

export type Side = 'left' | 'right';

/**
 * How far below its highest point the page lies at the spine, in pixels.
 */
export const DEEPEST = 13;

/**
 * Steepest slant given to anything written on the page, in degrees.
 */
const STEEPEST = 4;

// Distance from the spine as a share of the page width, and the depth there.
const CREST = [0.2, 0] as const;
const HOLLOW = [0.8, 6.5] as const;
const LIP = [1, 4] as const;

/**
 * Finds how far the page lies below its highest point: it climbs out of the spine to a crest, sinks a little and
 * lifts again at the outer edge.
 * @param t - Distance from the spine, 0 to 1 of the page width.
 * @returns Pixels.
 */
export function pageDepth(t: number): number {
    const along = Math.max(0, Math.min(1, t));
    if (along <= CREST[0]) return DEEPEST * (1 - along / CREST[0]) ** 3.2;
    const [from, to] = along <= HOLLOW[0] ? [CREST, HOLLOW] : [HOLLOW, LIP];
    const share = (along - from[0]) / (to[0] - from[0]);
    return from[1] + ((to[1] - from[1]) * (1 - Math.cos(Math.PI * share))) / 2;
}

/**
 * Turns a place across a page into its distance from the spine.
 * @param side - Side of the book.
 * @param x - Pixels from the left of the page.
 * @param width - Width of the page.
 * @returns 0 at the spine, 1 at the outer edge.
 */
function fromSpine(side: Side, x: number, width: number): number {
    return side === 'right' ? x / width : 1 - x / width;
}

// Closer together where the curve turns fast, and at the outer corner.
const STOPS = [
    ...Array.from({ length: 20 }, (_, index) => index / 100),
    ...Array.from({ length: 31 }, (_, index) => 0.2 + index * 0.025),
    0.96,
    0.972,
    0.982,
    0.99,
    0.995,
    1,
];

/**
 * How far the outer corner is rounded off at a distance from the spine, in pixels.
 * @param t - Distance from the spine.
 * @returns Pixels taken off the head and the foot.
 */
function corner(t: number): number {
    const [start, radius] = [0.97, 5];
    if (t <= start) return 0;
    const share = (t - start) / (1 - start);
    return radius * (1 - Math.sqrt(1 - share * share));
}

/**
 * The joints of the outline of an open page: how far across each is, as a share of the width, and how far in from the
 * head and from the foot the paper starts there.
 * @param side - Side of the book.
 * @returns The joints from left to right.
 */
export function outlineJoints(side: Side): { across: number; head: number; foot: number }[] {
    const joints = STOPS.map((t) => ({
        across: side === 'right' ? t : 1 - t,
        head: pageDepth(t) + corner(t),
        foot: DEEPEST - pageDepth(t) + corner(t),
    }));
    return side === 'right' ? joints : joints.reverse();
}

/**
 * The outline of an open page.
 * @param side - Side of the book.
 * @returns The value for a clip path.
 */
export function pageOutline(side: Side): string {
    const joints = outlineJoints(side).map((joint) => ({ ...joint, x: Number((joint.across * 100).toFixed(2)) }));
    const head = joints.map(({ x, head }) => `${x}% ${head.toFixed(2)}px`);
    const foot = [...joints].reverse().map(({ x, foot }) => `${x}% calc(100% - ${foot.toFixed(2)}px)`);
    return `polygon(${[...head, ...foot].join(', ')})`;
}

/**
 * Finds how something that lies across part of a page sits on the curve.
 * @param side - Side of the book.
 * @param left - Its left edge, in pixels from the left of the page.
 * @param span - Its width.
 * @param width - Width of the page.
 * @returns How far to move it down, and how far to slant it in degrees.
 */
export function sitOn(side: Side, left: number, span: number, width: number): { drop: number; slant: number } {
    const atLeft = pageDepth(fromSpine(side, left, width));
    const atRight = pageDepth(fromSpine(side, left + span, width));
    const slant = (Math.atan2(atRight - atLeft, span) * 180) / Math.PI;
    return { drop: (atLeft + atRight) / 2, slant: Math.max(-STEEPEST, Math.min(STEEPEST, slant)) };
}

/**
 * Wraps a drawing for use as an image in a style.
 * @param width - Its width.
 * @param height - Its height.
 * @param body - What is drawn.
 * @returns A url() value.
 */
function drawing(width: number, height: number, body: string): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * Height of the drawing that holds one ruled line, which hangs this far below the row it rules.
 */
export const RULE_DROP = DEEPEST + 2;

/**
 * How something was moved down and slanted to sit on the curve.
 */
export type Seat = ReturnType<typeof sitOn>;

/**
 * Draws the ruled line under something, bent like the part of the page it lies on. Under something that was moved to
 * sit on the curve, only what that move leaves over is drawn, in an image that starts `DEEPEST` above the row.
 * @param side - Side of the book.
 * @param left - Its left edge, in pixels from the left of the page.
 * @param span - Its width.
 * @param width - Width of the page.
 * @param colour - Colour of the line.
 * @param seat - How what is ruled was moved, when it was.
 * @returns An image as wide as what is ruled.
 */
export function ruleImage(side: Side, left: number, span: number, width: number, colour: string, seat?: Seat): string {
    const points = Array.from({ length: 61 }, (_, index) => {
        const x = (span * index) / 60;
        const depth = pageDepth(fromSpine(side, left + x, width));
        const y = seat ? DEEPEST + depth - seat.drop - (x - span / 2) * Math.tan((seat.slant * Math.PI) / 180) : depth;
        return `${x.toFixed(1)},${(y + 0.5).toFixed(2)}`;
    }).join(' ');
    const height = seat ? DEEPEST + RULE_DROP : RULE_DROP;
    return drawing(span, height, `<polyline points="${points}" fill="none" stroke="${colour}"/>`);
}

/**
 * Space between the dots of the paper, across and down.
 */
export const DOT_GAP = 18;

/**
 * Places one row of the paper's dots, each lowered by the curve. The row repeats down the page.
 * @param side - Side of the book.
 * @param width - Width of the page.
 * @returns Centres in a row as tall as the gap between rows; a dot near an edge of the row comes twice or
 * three times, so that what leaves at the foot comes in again at the head.
 */
export function dotPlaces(side: Side, width: number): { x: number; y: number }[] {
    return Array.from({ length: Math.ceil(width / DOT_GAP) }, (_, index) => {
        const x = index * DOT_GAP + DOT_GAP / 2;
        const y = (DOT_GAP / 2 + pageDepth(fromSpine(side, x, width))) % DOT_GAP;
        return [y - DOT_GAP, y, y + DOT_GAP].map((at) => ({ x, y: at }));
    }).flat();
}

/**
 * How far the page edges stand out past the page at most, in pixels.
 */
export const BLOCK_MARGIN = 12;

/**
 * Draws a soft shadow below a shape, as fainter copies of it set further down.
 * @param points - Outline of the shape.
 * @returns The copies.
 */
const shadowOf = (points: string): string =>
    [6, 4, 2]
        .map((drop) => `<polygon points="${points}" transform="translate(0 ${drop})" fill="#0c0904" opacity=".12"/>`)
        .join('');

/**
 * Draws the edges of the pages under one side. They come out of the fold together and spread towards the outer edge.
 * @param side - Side of the book.
 * @param width - Width of the page.
 * @param height - Height of the page.
 * @param sheets - How many edges show.
 * @param paper - Colour of a page edge.
 * @param line - Colour of the line between two.
 * @returns An image wider and taller than the page by the margin.
 */
export function blockImage(
    side: Side,
    width: number,
    height: number,
    sheets: number,
    paper: string,
    line: string,
): string {
    const edges = Array.from({ length: sheets }, (_, index) => {
        const below = sheets - index;
        const places = STOPS.map((t) => {
            const share = Math.min(1, t / 0.3);
            const fan = share * share * (3 - 2 * share);
            const out =
                side === 'right' ? t * width + below * 2 * fan : BLOCK_MARGIN + (1 - t) * width - below * 2 * fan;
            const head = pageDepth(t) + corner(t);
            const foot = height - DEEPEST + pageDepth(t) - corner(t) + below * 2.4 * fan;
            return { x: out.toFixed(1), head: (head + 1).toFixed(2), foot: foot.toFixed(2) };
        });
        const outline = [
            ...places.map(({ x, head }) => `${x},${head}`),
            ...[...places].reverse().map(({ x, foot }) => `${x},${foot}`),
        ].join(' ');
        const edge = `<polygon points="${outline}" fill="${paper}" stroke="${line}"/>`;
        // The lowest one throws the shadow of the block, drawn here as a filter on the element is slow.
        return index === 0 ? `${shadowOf(outline)}${edge}` : edge;
    }).join('');
    return drawing(width + BLOCK_MARGIN, height + BLOCK_MARGIN, edges);
}

/**
 * Draws one ruled line of a writing space, bent like the part of the page it lies on. It repeats down the space.
 * @param side - Side of the book.
 * @param left - Left edge of the space, in pixels from the left of the page.
 * @param span - Its width.
 * @param width - Width of the page.
 * @param gap - Height of one written line.
 * @param colour - Colour of the ink.
 * @returns An image as tall as one written line.
 */
export function fieldImage(side: Side, left: number, span: number, width: number, gap: number, colour: string): string {
    const points = Array.from({ length: 61 }, (_, index) => {
        const x = (span * index) / 60;
        const y = Math.min(gap - 0.5, gap - 8 + pageDepth(fromSpine(side, left + x, width)));
        return `${x.toFixed(1)},${y.toFixed(2)}`;
    }).join(' ');
    const line = `<polyline points="${points}" fill="none" stroke="${colour}" stroke-opacity="0.2"/>`;
    return drawing(span, gap, line);
}
