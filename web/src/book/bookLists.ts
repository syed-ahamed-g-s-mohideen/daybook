import type { BookData, ViewportMode } from './types';
import type { BookFilters } from '../app/useBookFilters';
import type { Checklist, Todo, Transaction } from '../../../shared/schemas';
import type { PageList } from '../utils/bookSpreads';
import type { WorkspaceMeta } from '../profiles';
import { billList, monthSummary } from '../../../shared/budget';
import { dashboardFigures } from '../dashboard/figures';
import { earlierEntries } from '../utils/entries';
import { formatMoney } from '../../../shared/money';
import { ledgerFigures } from '../money/ledgerFigures';
import { sortNotes } from '../notes/notesLists';
import { displayLabel } from '../utils/labels';
import { tasksInOrder } from '../utils/tasks';
import { PAD_COUNTED_HEIGHT } from '../app/viewport';

// Heights in pixels of what is listed, gap included, and the room that the shortest book leaves for it.
const PAGE = 420;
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
 * What stands on a page of the pad besides the rows of a list, in pixels: on the first page and on a later one.
 */
type Around = [first: number, rest: number];

/**
 * A list on the pad: the height of a row, gap included, or of each row, and what stands around them.
 */
type PadRows = { row: number | number[]; around: Around };

// Notes are cards of one height, side by side on a tablet.
const NOTE = 130;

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
    const scale = (padHeight - 150) / (PAD_COUNTED_HEIGHT - 150);
    /**
     * Fits the room for checklists to the pad.
     * @param room - Room on the counted page.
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
     * Gives a list of the pad the height of its rows there, and the room that the page leaves for them.
     * @param list - The list of a computer.
     * @param phone - Its rows on a phone.
     * @param tablet - Its rows on a tablet.
     * @returns The list for this layout.
     */
    const rows = (list: PageList, phone: PadRows, tablet: PadRows): PageList => {
        if (mode === 'pc') return list;
        const { row, around } = mode === 'phone' ? phone : tablet;
        const [first, rest] = around.map((taken) => Math.max(0, padHeight - taken));
        return { ...list, sizes: typeof row === 'number' ? list.sizes.map(() => row) : row, first, rest };
    };
    /**
     * The same for cards side by side, which end with a whole row of them.
     * @param list - The list of a computer.
     * @param height - Height of a row of cards.
     * @param phone - What stands around them on a phone, and how many are side by side.
     * @param tablet - The same on a tablet.
     * @returns The list for this layout.
     */
    const grid = (list: PageList, height: number, phone: [Around, number], tablet: [Around, number]): PageList => {
        if (mode === 'pc') return list;
        const [around, across] = mode === 'phone' ? phone : tablet;
        const [first, rest] = around.map((taken) => Math.max(1, Math.floor((padHeight - taken) / height)) * across);
        return { ...list, sizes: list.sizes.map(() => 1), first, rest };
    };
    /**
     * A list of tasks, where one with a date takes two lines on the pad too.
     * @param key - Name of the list.
     * @param todos - The tasks.
     * @returns The list for this layout.
     */
    const taskRows = (key: string, todos: Todo[]): PageList => {
        const row = todos.map(({ due }) => (due ? 53 : 45));
        return rows(tasks(key, todos, 400), { row, around: [285, 250] }, { row, around: [290, 255] });
    };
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

    // Letters that a row has room for, beyond those on a phone 390 pixels wide. A longer row takes a second line.
    const extra = (window.innerWidth - 390) / 7;
    /**
     * Height of a row that ends with an amount, on a phone.
     * @param cents - The amount.
     * @param room - Letters that fit behind the name on a phone 390 pixels wide.
     * @param wrapped - Height of one that takes a second line.
     * @returns The height.
     */
    const withAmount = (cents: number, room: number, wrapped = 84) =>
        formatMoney(cents, data.settings.currency).length > room + extra ? wrapped : 54;
    /**
     * Heights of the recurring rules of one kind on a phone, where a rule that runs has a button to stop it.
     * @param kind - Bills or income.
     * @returns Their heights.
     */
    const ruleRows = (kind: 'expense' | 'income') =>
        recurring(kind).map(({ amount, start, end }) =>
            withAmount(amount, start <= data.today && (!end || end > data.today) ? 1 : 8),
        );
    /**
     * Height of an entry of the ledger on a phone, where the name and the category share a line.
     * @param entry - The entry.
     * @returns The height.
     */
    const entryRow = (entry: Transaction) => {
        const label = displayLabel(entry.category);
        return (entry.note || label).length + label.length > 20 + extra ? 84 : 59;
    };

    const dueBills = billList(data, data.today);
    // A tablet has two columns on the first page, where a bill takes two lines, and one on a later page.
    const inColumn = ((padHeight - 368) * 54) / 87;
    const bills = rows(
        even('bills', dueBills.length, 56, 340),
        { row: dueBills.map(({ amount }) => withAmount(amount, 3.5, 87)), around: [355, 247] },
        { row: 54, around: [padHeight - inColumn, 253] },
    );

    // A taller phone takes more cards, but two long ones never fit one of its pages.
    const cardRoom = mode === 'phone' ? Math.min(fitted(PAD_CARDS), 540) : fitted(PAD_CARDS);

    return [
        [
            bills,
            rows(
                even('events', data.todayData.events.length, 40, 160),
                { row: 45, around: [350, 250] },
                { row: 45, around: [220, 255] },
            ),
        ],
        // A list that the filter leaves out takes no page.
        [
            ...(filters.todoFilter === 'Done' ? [] : [named(taskRows('open', open), open)]),
            ...(filters.todoFilter === 'Open' ? [] : [named(taskRows('done', done), done)]),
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
            rows(
                even('accounts', data.accounts.length, 52, 104),
                { row: 52, around: [397, 250] },
                { row: 52, around: [290, 275] },
            ),
            rows(
                even('categories', dashboardFigures(chapter).cats.length, 36, 180),
                { row: 32, around: [442, 210] },
                { row: 32, around: [260, 215] },
            ),
        ],
        [
            named(
                grid(
                    even('series', data.events.filter((ev) => ev.repeat !== 'none').length, 54, 460),
                    57,
                    [[195, 250], 1],
                    [[210, 255], 2],
                ),
                data.events.filter((ev) => ev.repeat !== 'none'),
            ),
            named(
                rows(
                    even('agenda', data.agenda.length, 42, 378, 378),
                    { row: 57, around: [261, 198] },
                    { row: 45, around: [240, 210] },
                ),
                data.agenda,
            ),
        ],
        [
            named(
                grid(even('pinned', notes.pinnedNotes.length, 1, 6, 6), NOTE, [[140, 143], 1], [[146, 145], 2]),
                notes.pinnedNotes,
            ),
            named(
                grid(even('notes', notes.otherNotes.length, 1, 6, 6), NOTE, [[172, 143], 1], [[146, 145], 2]),
                notes.otherNotes,
            ),
        ],
        [
            named(
                rows(
                    even('ledger', ledger.length, 58, 406),
                    {
                        row: ledger.map(entryRow),
                        around: [245, 248],
                    },
                    { row: 59, around: [217, 253] },
                ),
                ledger,
            ),
            grid(even('tiles', data.accounts.length, 1, 6, 16), 57, [[426, 205], 2], [[311, 210], 2]),
        ],
        [
            rows(
                even('due', monthSummary(data, filters.overviewMonth).due.length, 56, 290),
                { row: 54, around: [378, 250] },
                { row: 55, around: [405, 255] },
            ),
        ],
        [
            named(
                rows(
                    even('expense', rules('expense'), 56, 392),
                    { row: ruleRows('expense'), around: [287, 247] },
                    { row: 55, around: [277, 253] },
                ),
                recurring('expense'),
            ),
            named(
                rows(
                    even('income', rules('income'), 56, 448),
                    { row: ruleRows('income'), around: [212, 247] },
                    { row: 55, around: [218, 253] },
                ),
                recurring('income'),
            ),
        ],
        [
            named(
                rows(
                    even('accounts', data.accounts.length, 56, PAGE),
                    { row: data.accounts.map(({ balance }) => withAmount(balance, 12)), around: [213, 250] },
                    { row: 55, around: [220, 255] },
                ),
                data.accounts,
            ),
        ],
        [
            rows(
                even('entries', earlierEntries(data.journal, data.today).length, 80, 360),
                { row: 81, around: [142, 178] },
                { row: 81, around: [146, 182] },
            ),
        ],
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
