import {
    BLOCK_MARGIN,
    blockImage,
    DEEPEST,
    DOT_GAP,
    dotPlaces,
    fieldImage,
    pageOutline,
    ruleImage,
    type Seat,
    type Side,
    sitOn,
    RULE_DROP,
} from '../utils/pageCurve';

/**
 * The pages of the open book, the one under a closed cover and the one inside it.
 */
const PAGES = '.pc-book-shell > section, #pc-closed-under, #pc-closed-back-page';

/**
 * What is moved as one piece.
 */
const PIECES = 'button, input, select, textarea, svg, img, canvas, a';

/**
 * Lists that open over the page are left as they are.
 */
const OVERLAYS = '.book-dd-menu, [role="listbox"], [role="menu"], [role="dialog"]';

/**
 * Writing spaces whose lines are bent instead of the space being moved.
 */
const FIELDS = '.ruled-field';

/**
 * Tallest thing that is slanted as well as moved.
 */
const TALLEST_SLANTED = 48;

type Move = { element: HTMLElement; translate: string; rotate: string };
type Rule = { element: HTMLElement; left: number; span: number; colour: string; seat?: Seat };
type Field = { element: HTMLElement; left: number; span: number; gap: number };

/**
 * Whether an element has words of its own, not only elements.
 * @param element - The element.
 * @returns True when a child is text that shows.
 */
function hasWords(element: Element): boolean {
    return [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.nodeValue!.trim() !== '');
}

/**
 * Whether an element is drawn as a box of its own.
 * @param style - Its computed style.
 * @returns True when it has a ground or a line all round.
 */
function isBoxed(style: CSSStyleDeclaration): boolean {
    const ground = style.backgroundColor !== 'rgba(0, 0, 0, 0)' || style.backgroundImage !== 'none';
    return ground || (parseFloat(style.borderTopWidth) > 0 && parseFloat(style.borderBottomWidth) > 0);
}

/**
 * Whether an element is ruled off below and left open above.
 * @param style - Its computed style.
 * @returns True when its only line across shows at the foot.
 */
function isUnderlined(style: CSSStyleDeclaration): boolean {
    return (
        parseFloat(style.borderBottomWidth) > 0 &&
        parseFloat(style.borderTopWidth) === 0 &&
        style.borderBottomStyle !== 'none' &&
        style.borderBottomColor !== 'rgba(0, 0, 0, 0)'
    );
}

/**
 * Whether an element is moved whole rather than piece by piece.
 * @param element - The element.
 * @param style - Its computed style.
 * @param pageWidth - Width of its page.
 * @returns True for a piece.
 */
function isPiece(element: HTMLElement, style: CSSStyleDeclaration, pageWidth: number): boolean {
    // A piece that is drawn inline cannot be moved, so what holds it is.
    if (style.display === 'inline' || style.display === 'contents') return false;
    // What holds a menu is never moved, or the menu would be held behind what follows it.
    if (element.querySelector(OVERLAYS) || element.querySelector(':scope > [aria-haspopup]')) return false;
    if (element.matches(PIECES) || hasWords(element) || element.childElementCount === 0) return true;
    // A box that cuts off or scrolls what it holds moves with it, or moving the words inside would cut them. A tall
    // one is left to its parts, which have room.
    const isRowCut = style.overflowY !== 'visible' && element.offsetHeight <= 2 * TALLEST_SLANTED;
    if (isRowCut || element.matches('.overflow-x-auto')) return true;
    const children = [...element.children];
    if (children.every((child) => getComputedStyle(child).display === 'inline')) return true;
    return isBoxed(style) && element.offsetWidth < pageWidth * 0.6;
}

/**
 * Finds how far from the left of the document an element is laid out. Turning and moving it does not count.
 * @param element - The element.
 * @returns Pixels.
 */
function laidLeft(element: HTMLElement): number {
    let left = 0;
    for (let at: Element | null = element; at; at = (at as HTMLElement).offsetParent) {
        left += (at as HTMLElement).offsetLeft;
    }
    return left;
}

/**
 * Finds where something is laid out on its page, which holds while the page itself is turned over.
 * @param element - What to find. A drawing is taken to fill what holds it.
 * @param page - Its page.
 * @returns Its left edge from that of the page, and its size.
 */
function placeOn(element: Element, page: HTMLElement) {
    const box = element instanceof HTMLElement ? element : element.parentElement!;
    return { left: laidLeft(box) - laidLeft(page), width: box.offsetWidth, height: box.offsetHeight };
}

/**
 * Dot rows already drawn, by side, width and colour.
 */
const dotRows = new Map<string, string>();

/**
 * Draws a row of dots to a bitmap, once: a vector tile is drawn again at every paint, which is slow.
 * @param side - Side of the book.
 * @param width - Width of the page.
 * @param colour - Colour of the dots.
 * @returns The value for a background image.
 */
function dotRow(side: Side, width: number, colour: string): string {
    const key = `${side}|${width}|${colour}`;
    let row = dotRows.get(key);
    if (!row) {
        const scale = window.devicePixelRatio;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(DOT_GAP * scale);
        const ink = canvas.getContext('2d')!;
        ink.scale(canvas.width / width, canvas.height / DOT_GAP);
        ink.fillStyle = colour;
        for (const { x, y } of dotPlaces(side, width)) {
            ink.beginPath();
            ink.arc(x, y, 1, 0, 2 * Math.PI);
            ink.fill();
        }
        row = `url("${canvas.toDataURL()}")`;
        dotRows.set(key, row);
    }
    return row;
}

/**
 * Takes off what an earlier pass set.
 * @param page - The page.
 */
function flatten(page: HTMLElement) {
    page.querySelectorAll<HTMLElement>('[data-draped]').forEach((element) => {
        element.style.translate = '';
        element.style.rotate = '';
        delete element.dataset.draped;
    });
    page.querySelectorAll<HTMLElement>('[data-ruled]').forEach((element) => {
        element.style.borderImage = '';
        delete element.dataset.ruled;
    });
    page.querySelectorAll<HTMLElement>('[data-lined]').forEach((element) => delete element.dataset.lined);
}

/**
 * Reads where everything on a page should go.
 * @param page - The page, flat.
 * @param side - Side of the book.
 * @returns What to move, which lines to draw, and which writing spaces to rule.
 */
function measure(page: HTMLElement, side: Side) {
    const pageWidth = page.offsetWidth;
    const moves: Move[] = [];
    const rules: Rule[] = [];
    const fields: Field[] = [];
    /**
     * Looks at the children of one element.
     * @param parent - The element.
     */
    const walk = (parent: Element) => {
        for (const child of parent.children) {
            const element = child as HTMLElement;
            if (element.matches(OVERLAYS)) continue;
            const style = getComputedStyle(element);
            if (element.matches(FIELDS)) {
                const place = placeOn(element, page);
                const gap = parseFloat(style.lineHeight);
                fields.push({ element, left: place.left, span: element.clientWidth, gap });
                continue;
            }
            // Something already turned or moved by the styles keeps its own place.
            const isPlaced = style.transform !== 'none' || style.translate !== 'none' || style.rotate !== 'none';
            const isWhole = !(element instanceof HTMLElement) || isPiece(element, style, pageWidth);
            if (isWhole) {
                const place = placeOn(element, page);
                if (!place.width || isPlaced) continue;
                const { drop, slant } = sitOn(side, place.left, place.width, pageWidth);
                const isSlanted = place.height <= TALLEST_SLANTED;
                moves.push({
                    element,
                    translate: `0 ${drop.toFixed(2)}px`,
                    rotate: isSlanted ? `${slant.toFixed(2)}deg` : '',
                });
                if (isUnderlined(style)) {
                    const colour = style.borderBottomColor;
                    const seat = { drop, slant: isSlanted ? slant : 0 };
                    rules.push({ element, left: place.left, span: place.width, colour, seat });
                }
                continue;
            }
            if (isUnderlined(style)) {
                const place = placeOn(element, page);
                const colour = style.borderBottomColor;
                rules.push({ element, left: place.left, span: place.width, colour });
            }
            walk(element);
        }
    };
    walk(page);
    return { moves, rules, fields };
}

/**
 * Lays everything on the pages of a book along their curve. Call it again whenever what they hold changes.
 * @param root - What holds the pages.
 */
export function drapePages(root: HTMLElement) {
    const pages = [...root.querySelectorAll<HTMLElement>(PAGES)];
    const theme = getComputedStyle(root);
    const colour = theme.getPropertyValue('--paper-dot').trim();
    const ink = theme.getPropertyValue('--ink').trim();
    pages.forEach(flatten);
    const measured = pages.map((page) => {
        const side: Side = page.classList.contains('paper-sheet-left') ? 'left' : 'right';
        return { page, side, width: page.offsetWidth, ...measure(page, side) };
    });
    for (const { side, width } of measured) {
        // Set on the document, so that the copies on a turning sheet read the same.
        const { style } = document.documentElement;
        style.setProperty(`--dots-${side}`, dotRow(side, width, colour));
    }
    for (const { moves, rules, fields, side, width } of measured) {
        for (const { element, left, span, gap } of fields) {
            element.style.setProperty('--field-lines', fieldImage(side, left, span, width, gap, ink));
            element.dataset.lined = '';
        }
        for (const { element, translate, rotate } of moves) {
            element.style.translate = translate;
            element.style.rotate = rotate;
            element.dataset.draped = '';
        }
        for (const { element, left, span, colour: line, seat } of rules) {
            const image = ruleImage(side, left, span, width, line, seat);
            const tall = seat ? DEEPEST + RULE_DROP : RULE_DROP;
            // A border image hangs below its row without adding to what the page can scroll.
            element.style.borderImage = `${image} 0 0 100% 0 / 0 0 ${tall}px 0 / 0 0 ${RULE_DROP}px 0`;
            element.dataset.ruled = '';
        }
    }
}

/**
 * Draws the edges of the pages that lie under each side of the open book.
 * @param root - What holds the book.
 */
function drawBlock(root: HTMLElement) {
    const theme = getComputedStyle(root);
    const paper = theme.getPropertyValue('--page-edge').trim();
    const line = theme.getPropertyValue('--page-edge-line').trim();
    root.querySelectorAll<HTMLElement>('.page-stack').forEach((stack) => {
        const { dataset } = stack;
        const width = stack.offsetWidth - BLOCK_MARGIN;
        const height = stack.offsetHeight - BLOCK_MARGIN;
        const side: Side = stack.classList.contains('page-stack-left') ? 'left' : 'right';
        const sheets = Number(dataset.sheets);
        stack.style.setProperty('--block', blockImage(side, width, height, sheets, paper, line));
    });
}

/**
 * Lays the pages again if they were written to since the last time; set while the pages are watched.
 */
let layWritten: () => void;

/**
 * Brings the curve up to date before the pages are copied. What is already laid is not laid again.
 */
export function drapeWritten(): void {
    layWritten();
}

/**
 * Cuts the pages to their outline, and keeps what they hold on the curve while the book is shown.
 * @param stage - What holds the book.
 * @param onLaid - Runs after the pages have been laid.
 * @returns Stops watching.
 */
export function watchPages(stage: HTMLElement, onLaid: () => void): () => void {
    for (const side of ['left', 'right'] as const) {
        document.documentElement.style.setProperty(`--outline-${side}`, pageOutline(side));
    }
    /**
     * Lays the pages again. A call after the watching has stopped finds nothing new and does no harm.
     */
    const drape = () => {
        drapePages(stage);
        drawBlock(stage);
        onLaid();
    };
    const written = new MutationObserver(drape);
    stage.querySelectorAll(PAGES).forEach((page) => {
        written.observe(page, { childList: true, characterData: true, subtree: true });
    });
    const themed = new MutationObserver(drape);
    themed.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    const sized = new ResizeObserver(drape);
    sized.observe(stage);
    void document.fonts.ready.then(drape);
    drape();
    /**
     * Lays the pages if the watcher has writing it has not been told of yet.
     */
    layWritten = () => {
        if (written.takeRecords().length) drape();
    };
    return () => {
        written.disconnect();
        themed.disconnect();
        sized.disconnect();
    };
}
