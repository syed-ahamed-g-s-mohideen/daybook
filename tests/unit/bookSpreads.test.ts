import { describe, expect, it } from 'vitest';
import {
    RIBBON_AT,
    SECTIONS,
    backSheet,
    buildBook,
    chapterStarts,
    cutList,
    footEdges,
    isContinued,
    markAt,
    padSheet,
    pagingOf,
    pageLabel,
    pagesPassed,
    ribbonPlace,
    sectionSpreads,
    spreadIndex,
    tabState,
    tabsBetween,
    type PageList,
} from '../../web/src/utils/bookSpreads';
import { bundleLeaf, bundleSize } from '../../web/src/utils/sheetTurn';

/**
 * A list of equal items.
 * @param key - Name of the list.
 * @param count - Number of items.
 * @param first - Items on the first spread.
 * @param rest - Items on a later page.
 * @returns The list.
 */
function list(key: string, count: number, first: number, rest: number): PageList {
    return { key, sizes: Array.from({ length: count }, () => 1), first, rest };
}

/**
 * A book where each section holds the lists given for it.
 * @param filled - Lists by position of the section.
 * @returns The spreads.
 */
function bookWith(filled: Record<number, PageList[]> = {}) {
    return buildBook(
        SECTIONS.map((_, section) => filled[section] ?? []),
        2,
        [],
    );
}

describe('cutList', () => {
    // Test Description: the first page takes its room, and each later page its own.
    it('fills the first page and then the later ones', () => {
        expect(cutList([1, 1, 1, 1, 1, 1], 2, 3)).toEqual([
            { from: 0, to: 2 },
            { from: 2, to: 5 },
            { from: 5, to: 6 },
        ]);
    });

    // Test Description: an empty list still has its first page.
    it('keeps one empty page for an empty list', () => {
        expect(cutList([], 5, 5)).toEqual([{ from: 0, to: 0 }]);
    });

    // Test Description: an item taller than a page lies alone on one.
    it('gives an item that is too tall a page of its own', () => {
        expect(cutList([9, 1, 9], 4, 4)).toEqual([
            { from: 0, to: 1 },
            { from: 1, to: 2 },
            { from: 2, to: 3 },
        ]);
    });
});

describe('sectionSpreads', () => {
    // Test Description: what is left fills the left page and then the right, list after list.
    it('lays the rest of each list out in turn', () => {
        const spreads = sectionSpreads(4, [list('a', 5, 2, 2), list('b', 4, 2, 2)], 2, null);

        expect(spreads.map(({ left, right }) => [left, right])).toEqual([
            [null, null],
            [
                { key: 'a', from: 2, to: 4 },
                { key: 'a', from: 4, to: 5 },
            ],
            [{ key: 'b', from: 2, to: 4 }, null],
        ]);
        expect(spreads[0].first).toEqual({ a: { from: 0, to: 2 }, b: { from: 0, to: 2 } });
    });

    // Test Description: a section whose lists fit has one spread and nothing beyond it.
    it('has one spread when everything fits', () => {
        expect(sectionSpreads(0, [list('a', 2, 2, 2)], 2, null)).toHaveLength(1);
    });
});

describe('the book', () => {
    const book = bookWith({ 4: [list('a', 11, 2, 2)], 6: [list('b', 3, 1, 1)] });

    // Test Description: each section starts on a spread of its own, in book order.
    it('has a spread for every section and more for long lists', () => {
        expect(book.map((spread) => spread.section)).toEqual([0, 1, 2, 3, 4, 4, 4, 4, 5, 6, 6, 7, 8, 9, 10]);
        expect(chapterStarts(book)).toEqual([0, 3, 4, 8, 9, 14]);
    });

    // Test Description: a place is found by section, so it holds when an earlier section grows.
    it('finds a place and keeps it inside its section', () => {
        expect(spreadIndex(book, 2, 0, 2)).toBe(6);
        expect(spreadIndex(book, 2, 0, 99)).toBe(7);
        expect(spreadIndex(book, 0, 1, -1)).toBe(1);
    });

    // Test Description: a list goes on until the spread that holds its last item.
    it('tells where a list goes on', () => {
        expect(book.slice(4, 8).map((spread) => isContinued(spread, 'a'))).toEqual([true, true, true, false]);
        const [head, second] = sectionSpreads(0, [list('a', 3, 2, 2), list('b', 3, 2, 2)], 2, null);
        expect([isContinued(head, 'a'), isContinued(head, 'b')]).toEqual([true, true]);
        expect([isContinued(second, 'a'), isContinued(second, 'b')]).toEqual([false, false]);
    });

    // Test Description: page numbers count two to a spread, with the total.
    it('numbers both pages of a spread', () => {
        expect(pageLabel(3, 21)).toBe('p. 7-8 of 42');
    });
});

describe('tabState', () => {
    const starts = [0, 3, 4, 8, 9];

    // Test Description: a tab is on the right until its first page is turned, and joined while that page lies open.
    it('joins the tab of an open first spread', () => {
        expect(tabState('right', 2, 2, 4, starts)).toEqual({ isShown: true, isCurrent: true, isJoined: true });
        expect(tabState('left', 2, 2, 4, starts).isShown).toBe(false);
    });

    // Test Description: on a later spread the tab is on the left, joined only while its leaf shows that page.
    it('moves the tab to the left on a later spread', () => {
        expect(tabState('left', 2, 2, 5, starts)).toEqual({ isShown: true, isCurrent: true, isJoined: true });
        expect(tabState('left', 2, 2, 6, starts)).toEqual({ isShown: true, isCurrent: true, isJoined: false });
        expect(tabState('right', 2, 2, 5, starts).isShown).toBe(false);
        expect(tabState('right', 3, 2, 5, starts)).toEqual({ isShown: true, isCurrent: false, isJoined: false });
    });
});

describe('the leaves of a turn', () => {
    // Test Description: a turn takes one leaf per spread, and never more than five.
    it('caps a far turn', () => {
        expect([bundleSize(2, 3), bundleSize(8, 5), bundleSize(0, 30), bundleSize(4, 4)]).toEqual([1, 3, 5, 1]);
    });

    // Test Description: a tab rides the leaf that holds its first page, counted from the top of the bundle.
    it('puts each tab on its leaf', () => {
        expect([bundleLeaf(3, 3, 6), bundleLeaf(4, 3, 6)]).toEqual([0, 1]);
        expect([bundleLeaf(5, 6, 3), bundleLeaf(3, 6, 3)]).toEqual([0, 2]);
        expect([bundleLeaf(0, 0, 20), bundleLeaf(8, 0, 20), bundleLeaf(19, 0, 20)]).toEqual([0, 2, 4]);
    });
});

describe('the pages of the pad', () => {
    // Test Description: with one page to a turn, what is left of each list takes a page each.
    it('gives every slice a page of its own', () => {
        const pages = sectionSpreads(4, [list('a', 5, 2, 2), list('b', 4, 2, 2)], 1, null);

        expect(pages.map(({ left, right }) => [left, right])).toEqual([
            [null, null],
            [{ key: 'a', from: 2, to: 4 }, null],
            [{ key: 'a', from: 4, to: 5 }, null],
            [{ key: 'b', from: 2, to: 4 }, null],
        ]);
        expect(pages.map(({ page }) => page)).toEqual([0, 1, 2, 3]);
        expect(buildBook([[list('a', 3, 1, 1)], []], 1, []).map((page) => page.section)).toEqual([0, 0, 0, 1]);
    });

    // Test Description: the tabs that a turn takes with it are those of the first pages it turns, either way.
    it('lifts the tabs whose first page is turned', () => {
        const starts = [0, 1, 2, 5, 6];

        expect(tabsBetween(starts, 2, 3)).toEqual([2]);
        expect(tabsBetween(starts, 3, 4)).toEqual([]);
        expect(tabsBetween(starts, 3, 2)).toEqual([2]);
        expect(tabsBetween(starts, 1, 6)).toEqual([1, 2, 3]);
        expect(tabsBetween(starts, 4, 4)).toEqual([]);
    });

    // Test Description: a far turn stops at the first page of each chapter on the way, not at later pages.
    it('turns through the chapters between', () => {
        const starts = [0, 1, 2, 5, 6];

        expect(pagesPassed(starts, 0, 6)).toEqual([0, 1, 2, 5, 6]);
        expect(pagesPassed(starts, 6, 1)).toEqual([6, 5, 2, 1]);
        expect(pagesPassed(starts, 3, 4)).toEqual([3, 4]);
        expect(pagesPassed(starts, 2, 5)).toEqual([2, 5]);
    });

    // Test Description: the sheet that rolls names its chapter, the tabs on it and where pages are left rolled.
    it('describes the sheet between two pages of the front', () => {
        const starts = [0, 1, 2, 5, 6];

        expect(padSheet(starts, 0, 1)).toEqual({
            forward: true,
            lifted: [0],
            topIdx: 0,
            fromHasRoll: false,
            toHasRoll: true,
        });
        expect(padSheet(starts, 4, 3)).toEqual({
            forward: false,
            lifted: [],
            topIdx: 2,
            fromHasRoll: true,
            toHasRoll: true,
        });
        expect(padSheet(starts, 5, 0)).toEqual({
            forward: false,
            lifted: [0, 1, 2],
            topIdx: 0,
            fromHasRoll: true,
            toHasRoll: false,
        });
    });

    // Test Description: the back of the pad turns the other way up, a chapter at a time.
    it('describes the sheet between two chapters of the back', () => {
        expect(backSheet(2, 1, 6)).toEqual({
            forward: true,
            lifted: [],
            topIdx: 2,
            fromHasRoll: true,
            toHasRoll: true,
        });
        expect(backSheet(3, 5, 6)).toEqual({
            forward: false,
            lifted: [],
            topIdx: 5,
            fromHasRoll: true,
            toHasRoll: false,
        });
        expect(backSheet(5, 4, 6).fromHasRoll).toBe(false);
    });

    // Test Description: the foot shows an edge for each page that follows, and never more than three.
    it('counts the edges below the open page', () => {
        expect([footEdges(0, 20), footEdges(17, 20), footEdges(18, 20), footEdges(19, 20)]).toEqual([3, 2, 1, 0]);
        expect([footEdges(0, 1), footEdges(5, 2)]).toEqual([0, 0]);
    });
});

describe('the place of the ribbon', () => {
    // Test Description: the ribbon lies down the marked page, and hangs on that page's side of any other.
    it('hangs towards the marked page', () => {
        expect([ribbonPlace(null, 3), ribbonPlace(3, 3), ribbonPlace(1, 3), ribbonPlace(5, 3)]).toEqual([
            'loose',
            'laid',
            'before',
            'after',
        ]);
        expect(RIBBON_AT.before).toBeLessThan(RIBBON_AT.laid);
        expect(RIBBON_AT.after).toBeGreaterThan(RIBBON_AT.laid);
    });

    // Test Description: a page is named by its section and its place within it, so that it is found again.
    it('names a page so that it is found again', () => {
        const book = buildBook(
            SECTIONS.map((_, section) => (section === 4 ? [{ key: 'a', sizes: [2, 2, 2], first: 2, rest: 2 }] : [])),
            2,
            [],
        );
        const index = book.findIndex((spread) => spread.section === 4 && spread.page === 1);
        const { chapter, sub, page } = markAt(book, index);

        expect([chapter, sub, page]).toEqual([2, 0, 1]);
        expect(spreadIndex(book, chapter, sub, page)).toBe(index);
    });
});

describe('a section whose lists flow', () => {
    const toDo = SECTIONS.findIndex((place) => place.chapter === 0 && place.sub === 1);
    /**
     * A list of items of one height, two to its first page and three to a later one.
     * @param key - Name of the list.
     * @param count - Number of items.
     * @returns The list.
     */
    const list = (key: string, count: number) => ({ key, sizes: Array<number>(count).fill(10), first: 20, rest: 30 });

    it('keeps two short lists side by side on the first spread', () => {
        const [spread, ...more] = sectionSpreads(toDo, [list('open', 2), list('done', 1)], 2, null);

        expect(more).toEqual([]);
        expect(spread).toMatchObject({ first: { open: { from: 0, to: 2 }, done: { from: 0, to: 1 } }, left: null });
    });

    it.each([
        [2 as const, ['open 0-2 | open 2-5', 'open 5-7 | done 0-3', 'done 3-4 | -']],
        [1 as const, ['open 0-2 | -', 'open 2-5 | -', 'open 5-7 | -', 'done 0-3 | -', 'done 3-4 | -']],
    ])('shows all of one before any of the next, %i pages to a spread', (leaves, expected) => {
        const spreads = sectionSpreads(toDo, [list('open', 7), list('done', 4)], leaves, null);
        const written = spreads.map(({ left, right }) =>
            [left, right].map((page) => (page ? `${page.key} ${page.from}-${page.to}` : '-')).join(' | '),
        );

        expect(written).toEqual(expected);
        expect(spreads.map((spread) => spread.page)).toEqual(spreads.map((_, index) => index));
        expect(spreads[0].totals).toEqual({ open: 7, done: 4 });
    });
});

describe('a section that a page of the pad cannot hold whole', () => {
    /**
     * A list of items of one height, two to its first page and three to a later one.
     * @param key - Name of the list.
     * @param count - Number of items.
     * @returns The list.
     */
    const list = (key: string, count: number) => ({ key, sizes: Array<number>(count).fill(10), first: 20, rest: 30 });

    it('follows each half with what is left of its own list', () => {
        const spreads = sectionSpreads(5, [list('pinned', 6), list('notes', 3)], 1, ['notes']);
        const written = spreads.map(({ half, left }) => half ?? `${left!.key} ${left!.from}-${left!.to}`);

        expect(written).toEqual(['left', 'pinned 2-5', 'pinned 5-6', 'right', 'notes 2-3']);
        expect(spreads.map(({ page }) => page)).toEqual([0, 1, 2, 3, 4]);
    });

    it('stays one page where nothing is named for a right half', () => {
        expect(sectionSpreads(2, [list('leftLists', 1)], 1, null)).toHaveLength(1);
    });
});

describe('pagingOf', () => {
    /**
     * A list of items of one height, two to its first page and three to a later one.
     * @param key - Name of the list.
     * @param count - Number of items.
     * @returns The list.
     */
    const list = (key: string, count: number) => ({ key, sizes: Array<number>(count).fill(10), first: 20, rest: 30 });
    const notes = SECTIONS.findIndex((place) => place.chapter === 3);
    const book = buildBook(
        SECTIONS.map((_, section) => (section === notes ? [list('pinned', 6), list('notes', 3)] : [])),
        1,
        SECTIONS.map((_, section) => (section === notes ? ['notes'] : null)),
    );
    const pages = book.filter((spread) => spread.section === notes);

    it('lets a pager move within its half, and the arrows of the back through the chapter', () => {
        expect(pages.map((sheet) => pagingOf(book, sheet))).toEqual([
            { page: 0, pages: 3, chapterPage: 0, chapterPages: 5 },
            { page: 1, pages: 3, chapterPage: 1, chapterPages: 5 },
            { page: 2, pages: 3, chapterPage: 2, chapterPages: 5 },
            { page: 0, pages: 2, chapterPage: 3, chapterPages: 5 },
            { page: 1, pages: 2, chapterPage: 4, chapterPages: 5 },
        ]);
    });

    it('counts a section without halves from its first page', () => {
        const open = buildBook(
            SECTIONS.map(() => []),
            2,
            [],
        );

        expect(pagingOf(open, open[0])).toMatchObject({ page: 0, pages: 1 });
    });
});
