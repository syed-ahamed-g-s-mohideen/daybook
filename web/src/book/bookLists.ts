import type { BookData } from './types';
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

// Heights in pixels of what is listed, gap included, and the room that the shortest book leaves for it.
const PAGE = 420;
const ITEMS_PER_CARD = 9;

/**
 * Part of a checklist that fits one page.
 */
export type ChecklistPart = { list: Checklist; from: number; to: number };

/**
 * Splits the checklists of one column into parts that fit a page.
 * @param lists - All checklists.
 * @param side - 0 for the left column, 1 for the right.
 * @returns The parts, in order.
 */
export function checklistParts(lists: Checklist[], side: number): ChecklistPart[] {
    return lists
        .filter((_, index) => index % 2 === side)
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
 * The lists of every section of the book of a computer.
 * @param source - The book and its filters.
 * @returns One group of lists for each section, in book order.
 */
export function bookLists(source: { data: BookData; meta: WorkspaceMeta } & BookFilters) {
    const { data, meta, ...filters } = source;
    const chapter = {
        data,
        meta,
        ...filters,
        mode: 'pc' as const,
        subPages: { today: 0, schedule: 0, pinnedNotes: 0, notes: 0, money: 0, moneyPage: 0, journal: 0 },
        accById: new Map(data.accounts.map((account) => [account.id, account])),
        currentYm: data.today.slice(0, 7),
    };
    const inOrder = tasksInOrder(data.todos);
    const open = filters.todoFilter === 'Done' ? [] : inOrder.filter((todo) => !todo.done);
    const done = filters.todoFilter === 'Open' ? [] : inOrder.filter((todo) => todo.done);
    const notes = sortNotes(chapter);
    const [leftParts, rightParts] = [0, 1].map((side) => checklistParts(data.checklists, side));
    /**
     * Number of recurring rules of one kind.
     * @param kind - Bills or income.
     * @returns How many.
     */
    const rules = (kind: 'expense' | 'income') => data.recurring.filter((rule) => rule.kind === kind).length;
    /**
     * Heights of checklist parts.
     * @param parts - The parts.
     * @returns Their heights.
     */
    const cards = (parts: ChecklistPart[]) => parts.map(({ from, to }) => 160 + 30 * (to - from));

    return [
        [
            even('bills', billList(data, data.today).length, 56, 340),
            even('events', data.todayData.events.length, 40, 160),
        ],
        [tasks('open', open, 400), tasks('done', done, 400)],
        [
            { key: 'leftLists', sizes: cards(leftParts), first: 440, rest: PAGE },
            { key: 'rightLists', sizes: cards(rightParts), first: PAGE, rest: PAGE },
        ],
        [
            even('accounts', data.accounts.length, 52, 104),
            even('categories', dashboardFigures(chapter).cats.length, 36, 180),
        ],
        [
            even('series', data.events.filter((event) => event.repeat !== 'none').length, 54, 460),
            even('agenda', data.agenda.length, 42, 378, 378),
        ],
        [even('pinned', notes.pinnedNotes.length, 1, 4, 4), even('notes', notes.otherNotes.length, 1, 4, 4)],
        [
            even('ledger', ledgerFigures(chapter).filtered.length, 58, 406),
            even('tiles', data.accounts.length, 1, 6, 16),
        ],
        [even('due', monthSummary(data, filters.overviewMonth).due.length, 56, 290)],
        [even('expense', rules('expense'), 56, 392), even('income', rules('income'), 56, 448)],
        [even('accounts', data.accounts.length, 56, PAGE)],
        [even('entries', earlierEntries(data.journal, data.today).length, 80, 360)],
    ];
}
