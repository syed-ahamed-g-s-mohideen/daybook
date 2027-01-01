/**
 * One run of spreads, cut from the sections and their lists. A spread of a computer is two pages, of the pad one.
 */

/**
 * The sections in the order of the book, by chapter and page within the chapter.
 */
export const SECTIONS = [
    { chapter: 0, sub: 0 }, // Today
    { chapter: 0, sub: 1, isFlow: true }, // To-do: once it runs over, one list after the other
    { chapter: 0, sub: 2 }, // Checklists
    { chapter: 1, sub: 0 }, // Dashboard
    { chapter: 2, sub: 0 }, // Schedule
    { chapter: 3, sub: 0 }, // Notes
    { chapter: 4, sub: 0 }, // Money
    { chapter: 4, sub: 1 }, // Month
    { chapter: 4, sub: 2 }, // Recurring
    { chapter: 4, sub: 3 }, // Accounts
    { chapter: 5, sub: 0 }, // Journal
] as const;

/**
 * One list of a section: the height of each item, and the room for them.
 */
export type PageList = {
    key: string;
    sizes: number[];
    first: number; // Room on the first spread.
    rest: number; // Room on a later page.
    ids?: string[]; // Names of the items, in the order they are listed.
};

/**
 * The items of a list that lie on one page.
 */
export type Slice = { from: number; to: number };

/**
 * The part of a list on a later page.
 */
export type ListPage = Slice & { key: string };

/**
 * What one turn shows of a section.
 */
export type BookSpread = {
    section: number;
    page: number; // Counted within the section.
    first: Record<string, Slice>; // Filled on the first spread only.
    half?: 'left' | 'right'; // Which half of the first spread a page of the pad shows; absent when it shows both.
    left: ListPage | null;
    right: ListPage | null;
    totals: Record<string, number>; // Items in each list of the section.
};

/**
 * Cuts a list into pages. A page takes at least one item.
 * @param sizes - Height of each item.
 * @param first - Room on the first page.
 * @param rest - Room on each later page.
 * @returns The slice of each page.
 */
export function cutList(sizes: number[], first: number, rest: number): Slice[] {
    const slices: Slice[] = [];
    let from = 0;
    do {
        const room = slices.length ? rest : first;
        let to = from;
        let used = 0;
        while (to < sizes.length && (to === from || used + sizes[to] <= room)) used += sizes[to++];
        slices.push({ from, to });
        from = to;
    } while (from < sizes.length);
    return slices;
}

/**
 * Lays lists one after the other, each starting on a fresh page: all of the first, then all of the next. Only the
 * very first page keeps room for the section's heading.
 * @param section - Position of the section.
 * @param lists - Its lists, in reading order.
 * @param leaves - Pages in a spread.
 * @param totals - Items in each list.
 * @returns The spreads.
 */
function flowSpreads(section: number, lists: PageList[], leaves: 1 | 2, totals: Record<string, number>): BookSpread[] {
    const pages: ListPage[] = lists.flatMap((list, index) =>
        cutList(list.sizes, index ? list.rest : list.first, list.rest).map((slice) => ({ key: list.key, ...slice })),
    );

    return Array.from({ length: Math.ceil(pages.length / leaves) }, (_, page) => ({
        section,
        page,
        first: {},
        left: pages[page * leaves],
        right: leaves === 2 ? (pages[page * leaves + 1] ?? null) : null,
        totals,
    }));
}

/**
 * Lays out one section: its first spread, then what is left of each list, page after page. A page of the pad takes
 * one half of the first spread, and each half is followed by what is left of its own lists, so that a list is never
 * interrupted by the other half.
 * @param section - Position of the section.
 * @param lists - Its lists.
 * @param leaves - Pages in a spread.
 * @param rightLists - Lists of the right half, for a section that a page of the pad cannot hold whole; else null.
 * @returns At least one spread.
 */
export function sectionSpreads(
    section: number,
    lists: PageList[],
    leaves: 1 | 2,
    rightLists: string[] | null = null,
): BookSpread[] {
    const first: Record<string, Slice> = {};
    const totals: Record<string, number> = {};
    const later: ListPage[] = [];
    const isOver = lists.some((list) => cutList(list.sizes, list.first, list.rest).length > 1);
    if ((SECTIONS[section] as { isFlow?: boolean }).isFlow && isOver) {
        const counts = Object.fromEntries(lists.map((list) => [list.key, list.sizes.length]));
        return flowSpreads(section, lists, leaves, counts);
    }
    for (const list of lists) {
        const [head, ...tail] = cutList(list.sizes, list.first, list.rest);
        first[list.key] = head;
        totals[list.key] = list.sizes.length;
        later.push(...tail.map((slice) => ({ key: list.key, ...slice })));
    }
    const spreads: BookSpread[] = [];
    /**
     * Adds a page or a spread at the end of the section.
     * @param content - What lies on it.
     * @returns Nothing.
     */
    const add = (content: Pick<BookSpread, 'first' | 'left' | 'right' | 'half'>) =>
        spreads.push({ section, page: spreads.length, totals, ...content });

    if (leaves === 1 && rightLists) {
        for (const half of ['left', 'right'] as const) {
            add({ first, left: null, right: null, half });
            for (const page of later.filter(({ key }) => rightLists.includes(key) === (half === 'right')))
                add({ first: {}, left: page, right: null });
        }
        return spreads;
    }
    add({ first, left: null, right: null });
    for (let index = 0; index < later.length; index += leaves) {
        const [left, right = null] = later.slice(index, index + leaves);
        add({ first: {}, left, right });
    }
    return spreads;
}

/**
 * Joins the sections into the book.
 * @param sections - The lists of each section, in book order.
 * @param leaves - Pages in a spread.
 * @param rightLists - Lists of the right half of each section.
 * @returns Every spread in turn.
 */
export function buildBook(sections: PageList[][], leaves: 1 | 2, rightLists: (string[] | null)[] = []): BookSpread[] {
    return sections.flatMap((lists, section) => sectionSpreads(section, lists, leaves, rightLists[section]));
}

/**
 * Finds a page of a section, or its last page where the section has become shorter.
 * @param book - The spreads.
 * @param chapter - Chapter of the section.
 * @param sub - Page of the chapter.
 * @param page - BookSpread within the section.
 * @returns Position in the book.
 */
export function spreadIndex(book: BookSpread[], chapter: number, sub: number, page: number): number {
    const section = SECTIONS.findIndex((place) => place.chapter === chapter && place.sub === sub);
    const start = book.findIndex((spread) => spread.section === section);
    const length = book.filter((spread) => spread.section === section).length;
    return start + Math.max(0, Math.min(page, length - 1));
}

/**
 * Names the page at a position, so that it is found again when earlier lists grow.
 * @param book - The spreads.
 * @param index - Position in the book.
 * @returns Its chapter, the page of the chapter and the spread within its section.
 */
export function markAt(book: BookSpread[], index: number): { chapter: number; sub: number; page: number } {
    const { section, page } = book[index];
    const { chapter, sub } = SECTIONS[section];
    return { chapter, sub, page };
}

/**
 * How the ribbon hangs: down the spine of the marked page, else out of the foot on the side of that page.
 * One that marks no page rests at the head of the spine.
 */
export type RibbonPlace = 'laid' | 'before' | 'after' | 'loose';

/**
 * Where across the book the ribbon hangs, in percent of its width.
 */
// Either side of the spine, short of where the tabs at the foot begin.
export const RIBBON_AT: Record<RibbonPlace, number> = { laid: 50, before: 48, after: 52, loose: 50 };

/**
 * Places the ribbon.
 * @param mark - Position of the marked page, or null.
 * @param open - Position of the open page.
 * @returns How it hangs.
 */
export function ribbonPlace(mark: number | null, open: number): RibbonPlace {
    if (mark === null) return 'loose';
    if (mark === open) return 'laid';
    return mark < open ? 'before' : 'after';
}

/**
 * Finds where each chapter begins.
 * @param book - The spreads.
 * @returns The first spread of each chapter.
 */
export function chapterStarts(book: BookSpread[]): number[] {
    const chapters = [...new Set(SECTIONS.map((place) => place.chapter))];
    return chapters.map((chapter) => spreadIndex(book, chapter, 0, 0));
}

/**
 * Whether a list of a spread goes on after it.
 * @param spread - The spread.
 * @param key - The list.
 * @returns True when later spreads hold more of it.
 */
export function isContinued(spread: BookSpread, key: string): boolean {
    const slices = [spread.first[key], spread.left, spread.right].filter(
        (slice) => slice && (!('key' in slice) || slice.key === key),
    ) as Slice[];
    return Math.max(...slices.map((slice) => slice.to)) < spread.totals[key];
}

/**
 * Page numbers of a spread.
 * @param index - Position in the book.
 * @param spreads - Number of spreads.
 * @returns Both numbers and the total.
 */
export function pageLabel(index: number, spreads: number): string {
    return `p. ${index * 2 + 1}-${index * 2 + 2} of ${spreads * 2}`;
}

/**
 * How the tab of a chapter stands on one side of the open book.
 */
export type TabState = {
    isShown: boolean; // It is on this side.
    isCurrent: boolean; // Its chapter is open.
    isJoined: boolean; // Its leaf is the one that shows the page beside it.
};

/**
 * Places a tab: on the right until its chapter's first page has been turned, then on the left.
 * @param side - Side of the book.
 * @param chapter - Chapter of the tab.
 * @param open - The open chapter.
 * @param spread - The open spread.
 * @param starts - First spread of each chapter.
 * @returns How the tab stands.
 */
export function tabState(
    side: 'left' | 'right',
    chapter: number,
    open: number,
    spread: number,
    starts: number[],
): TabState {
    const isShown = side === 'left' ? starts[chapter] < spread : starts[chapter] >= spread;
    const isJoined = starts[chapter] === (side === 'left' ? spread - 1 : spread);
    return { isShown, isCurrent: isShown && chapter === open, isJoined };
}

/**
 * The chapters whose first page lies from one page up to, not including, another.
 * @param starts - First page of each chapter.
 * @param from - One page.
 * @param to - The other, before or after it.
 * @returns Their positions.
 */
export function tabsBetween(starts: number[], from: number, to: number): number[] {
    const [low, high] = [Math.min(from, to), Math.max(from, to)];
    return starts.flatMap((start, chapter) => (start >= low && start < high ? [chapter] : []));
}

/**
 * The pages that a turn of the pad stops at: both ends and each first page of a chapter between.
 * @param starts - First page of each chapter.
 * @param from - The open page.
 * @param to - The page turned to.
 * @returns The pages in turning order.
 */
export function pagesPassed(starts: number[], from: number, to: number): number[] {
    const between = starts.filter((start) => start > Math.min(from, to) && start < Math.max(from, to));
    return [from, ...(to > from ? between : between.reverse()), to];
}

/**
 * The sheet of the pad that rolls in one turn.
 */
export type PadSheet = {
    forward: boolean;
    lifted: number[]; // Tabs that go with it.
    topIdx: number; // Its chapter.
    fromHasRoll: boolean;
    toHasRoll: boolean;
};

/**
 * Describes the sheet that rolls between two pages of the front of the pad.
 * @param starts - First page of each chapter.
 * @param from - The open page.
 * @param to - The page turned to.
 * @returns The sheet.
 */
export function padSheet(starts: number[], from: number, to: number): PadSheet {
    const low = Math.min(from, to);
    return {
        forward: to > from,
        lifted: tabsBetween(starts, from, to),
        topIdx: starts.filter((start) => start <= low).length - 1,
        fromHasRoll: from > 0,
        toHasRoll: to > 0,
    };
}

/**
 * Describes the sheet that rolls between two chapters on the back of the pad, which turns the other way up.
 * @param from - The open chapter.
 * @param to - The chapter turned to.
 * @param chapters - Number of chapters.
 * @returns The sheet.
 */
export function backSheet(from: number, to: number, chapters: number): PadSheet {
    const high = Math.max(from, to);
    return {
        forward: to < from,
        // Every turned chapter keeps its tab on the back, so none goes with the sheet.
        lifted: [],
        topIdx: high,
        fromHasRoll: from < chapters - 1,
        toHasRoll: to < chapters - 1,
    };
}

/**
 * How many page edges show below the open page of the pad.
 * @param page - Zero-based open page.
 * @param pages - Number of pages.
 * @returns One for each page that follows, up to three.
 */
export function footEdges(page: number, pages: number): number {
    return Math.max(0, Math.min(3, pages - 1 - page));
}

/**
 * Where a page stands for those that turn by it: a pager of the pad moves within its own half, from where that half
 * begins to where the next does, and the arrows of the back go through the whole chapter.
 * @param spreads - The book.
 * @param sheet - The open spread.
 * @returns The page and the count of each.
 */
export function pagingOf(spreads: BookSpread[], sheet: BookSpread) {
    const section = spreads.filter((spread) => spread.section === sheet.section);
    const halfStart = section.slice(0, sheet.page + 1).findLast(({ half }) => half)?.page ?? 0;
    const nextHalf = section.find(({ half, page }) => half && page > sheet.page)?.page ?? section.length;
    const chapter = spreads.filter((spread) => SECTIONS[spread.section].chapter === SECTIONS[sheet.section].chapter);

    return {
        page: sheet.page - halfStart,
        pages: nextHalf - halfStart,
        chapterPage: chapter.indexOf(sheet),
        chapterPages: chapter.length,
    };
}
