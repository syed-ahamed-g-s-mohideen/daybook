import type { BookData, ViewportMode } from './types';
import type { BookFilters } from '../app/useBookFilters';
import type { Checklist, Todo } from '../../../shared/schemas';
import type { PageList } from '../utils/bookSpreads';
import type { WorkspaceMeta } from '../profiles';
import { billList, monthSummary } from '../../../shared/budget';
import { dashboardFigures } from '../dashboard/figures';
import { earlierEntries } from '../utils/entries';
import { ledgerFigures } from '../money/ledgerFigures';
import { sortNotes } from '../notes/notesLists';
import { tasksInOrder } from '../utils/tasks';
import { PAD_COUNTED_HEIGHT } from '../app/viewport';

// Heights in pixels of what is listed, gap included, and the room that the shortest book leaves for it.
const PAGE = 420;
// The same for the lists of the pad whose items differ in height.
const PAD_PAGE = 385;
// Room for checklists, whose cards are counted a little higher than they are.
const PAD_CARDS = 455;
const ITEMS_PER_CARD = 9;

/**
 * Part of a checklist that fits one page.
 */
export type ChecklistPart = { list: Checklist; from: number; to: number };

/**
 * Splits the checklists of one column into parts that fit a page.
 * @param lists - All checklists.
 * @param side - 0 for the left column, 1 for the right.
 * @param columns - Columns in use; the pad has one.
 * @returns The parts, in order.
 */
export function checklistParts(lists: Checklist[], side: number, columns: number): ChecklistPart[] {
    return lists
        .filter((_, index) => index % columns === side)
        .flatMap((list) =>
            Array.from({ length: Math.max(1, Math.ceil(list.items.length / ITEMS_PER_CARD)) }, (_, part) => {
                const from = part * ITEMS_PER_CARD;
                return { list, from, to: Math.min(list.items.length, from + ITEMS_PER_CARD) };
            }),
        );
}

/**
 * A list whose items are all as high as each other.
 * @param key - Name of the list.
 * @param count - Number of items.
 * @param height - Height of one.
 * @param first - Room on the first spread.
 * @param rest - Room on a later page.
 * @returns The list.
 */
function even(key: string, count: number, height: number, first: number, rest = PAGE): PageList {
    return { key, sizes: Array.from({ length: count }, () => height), first, rest };
}

/**
 * A list of tasks, where one with a date takes two lines.
 * @param key - Name of the list.
 * @param todos - The tasks.
 * @param first - Room on the first spread.
 * @returns The list.
 */
function tasks(key: string, todos: Todo[], first: number): PageList {
    return { key, sizes: todos.map((todo) => (todo.due ? 52 : 40)), first, rest: PAGE };
}

/**
 * Items on the first page of a list and on a later one.
 */
type Rows = [first: number, rest: number];

/**
 * The lists of every section of the book.
 * @param source - The book, its filters and the layout.
 * @returns One group of lists for each section, in book order.
 */
export function bookLists(
    source: { data: BookData; meta: WorkspaceMeta; mode: ViewportMode; padHeight: number } & BookFilters,
) {
    const { data, meta, mode, padHeight, ...filters } = source;
    // How much more, or less, a page of this pad holds than the one the counts were made for.
    // Headings and forms keep their size, so a page shorter than the counted one gives up more of its rows.
    const scale = Math.min(
        (padHeight - 150) / (PAD_COUNTED_HEIGHT - 150),
        (padHeight - 230) / (PAD_COUNTED_HEIGHT - 230),
    );
    /**
     * Fits a count or a height to the pad.
     * @param room - What the counted page holds.
     * @returns What this one holds.
     */
    const fitted = (room: number) => Math.max(1, Math.floor(room * scale));
    const chapter = {
        data,
        meta,
        ...filters,
        mode,
        subPages: { today: 0, moneyPage: 0 },
        accById: new Map(data.accounts.map((account) => [account.id, account])),
        currentYm: data.today.slice(0, 7),
    };
    const inOrder = tasksInOrder(data.todos);
    const open = filters.todoFilter === 'Done' ? [] : inOrder.filter((todo) => !todo.done);
    const done = filters.todoFilter === 'Open' ? [] : inOrder.filter((todo) => todo.done);
    const notes = sortNotes(chapter);
    const columns = mode === 'pc' ? 2 : 1;
    const [leftParts, rightParts] = [0, 1].map((side) => checklistParts(data.checklists, side, columns));
    /**
     * Counts a list of the pad in items instead of pixels. A count may be a fraction, so that a page a little taller takes one more.
     * @param list - The list of a computer.
     * @param phone - Items on a phone.
     * @param tablet - Items on a tablet.
     * @returns The list for this layout.
     */
    const counted = (list: PageList, phone: Rows, tablet: Rows): PageList => {
        if (mode === 'pc') return list;
        const [first, rest] = mode === 'phone' ? phone : tablet;
        return { ...list, sizes: list.sizes.map(() => 1), first: fitted(first), rest: fitted(rest) };
    };
    /**
     * Gives a list of the pad its room in pixels.
     * @param list - The list of a computer.
     * @param first - Room on the first page.
     * @returns The list for this layout.
     */
    const measured = (list: PageList, first: number): PageList =>
        mode === 'pc' ? list : { ...list, first: fitted(first), rest: fitted(PAD_PAGE) };
    /**
     * Names the items of a list, so that the page of any one can be found.
     * @param list - The list.
     * @param items - What it lists, in order.
     * @returns The list.
     */
    const named = (list: PageList, items: { id: string }[]): PageList => ({ ...list, ids: items.map(({ id }) => id) });
    /**
     * The recurring rules of one kind.
     * @param kind - Bills or income.
     * @returns The rules.
     */
    const recurring = (kind: 'expense' | 'income') => data.recurring.filter((rule) => rule.kind === kind);
    const ledger = ledgerFigures(chapter).filtered;
    /**
     * Number of recurring rules of one kind.
     * @param kind - Bills or income.
     * @returns How many.
     */
    const rules = (kind: 'expense' | 'income') => recurring(kind).length;
    /**
     * Heights of checklist parts.
     * @param parts - The parts.
     * @returns Their heights.
     */
    const cards = (parts: ChecklistPart[]) => parts.map(({ from, to }) => 160 + 30 * (to - from));

    // A taller phone takes more cards, but two long ones never fit one of its pages.
    const cardRoom = mode === 'phone' ? Math.min(fitted(PAD_CARDS), 540) : fitted(PAD_CARDS);

    return [
        [
            counted(even('bills', billList(data, data.today).length, 56, 340), [3.3, 4.6], [4, 8]),
            counted(even('events', data.todayData.events.length, 40, 160), [3, 8], [3, 9]),
        ],
        // A list that the filter leaves out takes no page.
        [
            ...(filters.todoFilter === 'Done' ? [] : [named(measured(tasks('open', open, 400), 300), open)]),
            ...(filters.todoFilter === 'Open' ? [] : [named(measured(tasks('done', done, 400), 200), done)]),
        ],
        [
            named(
                mode === 'pc'
                    ? { key: 'leftLists', sizes: cards(leftParts), first: 440, rest: PAGE }
                    : { key: 'leftLists', sizes: cards(leftParts), first: cardRoom, rest: cardRoom },
                leftParts.map(({ list }) => list),
            ),
            named(
                { key: 'rightLists', sizes: cards(rightParts), first: PAGE, rest: PAGE },
                rightParts.map(({ list }) => list),
            ),
        ],
        [
            counted(even('accounts', data.accounts.length, 52, 104), [3, 7], [4, 8]),
            counted(even('categories', dashboardFigures(chapter).cats.length, 36, 180), [5, 8], [5, 9]),
        ],
        [
            named(
                counted(
                    even('series', data.events.filter((ev) => ev.repeat !== 'none').length, 54, 460),
                    [8, 7],
                    [8, 14],
                ),
                data.events.filter((ev) => ev.repeat !== 'none'),
            ),
            named(counted(even('agenda', data.agenda.length, 42, 378, 378), [6, 7], [8, 9]), data.agenda),
        ],
        [
            named(counted(even('pinned', notes.pinnedNotes.length, 1, 6, 6), [3, 3.7], [6, 6.7]), notes.pinnedNotes),
            named(counted(even('notes', notes.otherNotes.length, 1, 6, 6), [3, 3.7], [6, 6.7]), notes.otherNotes),
        ],
        [
            named(counted(even('ledger', ledger.length, 58, 406), [4.6, 4.6], [6, 6]), ledger),
            counted(even('tiles', data.accounts.length, 1, 6, 16), [4, 12], [4, 12]),
        ],
        [counted(even('due', monthSummary(data, filters.overviewMonth).due.length, 56, 290), [4, 5], [3.9, 6])],
        [
            named(counted(even('expense', rules('expense'), 56, 392), [3, 4], [5, 7]), recurring('expense')),
            named(counted(even('income', rules('income'), 56, 448), [3, 4], [5, 7]), recurring('income')),
        ],
        [named(counted(even('accounts', data.accounts.length, 56, PAGE), [5, 7], [6, 8]), data.accounts)],
        [counted(even('entries', earlierEntries(data.journal, data.today).length, 80, 360), [3, 4], [3, 4])],
    ];
}

/**
 * The lists on the right half of each section, which a page of the pad shows after the left half. Null where one
 * page holds the section: the checklists, which a pad keeps in one column, and the tasks when a filter leaves one of
 * the two lists out.
 * @param todoFilter - Which tasks are shown.
 * @returns One entry for each section, in book order.
 */
export function rightLists(todoFilter: BookFilters['todoFilter']): (string[] | null)[] {
    return [
        ['events'],
        todoFilter === 'All' ? ['done'] : null,
        null,
        ['categories'],
        ['agenda'],
        ['notes'],
        ['ledger'],
        [],
        ['income'],
        ['accounts'],
        ['entries'],
    ];
}
