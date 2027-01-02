import type {
    Account,
    Checklist,
    Event,
    JournalEntry,
    Note,
    Recurring,
    Settings,
    Todo,
    Transaction,
} from '../../../shared/schemas';
import type { Due, YearSummary } from '../../../shared/budget';
import type { ModalRequest } from '../modal/types';
import type { BookSpread } from '../utils/bookSpreads';
import type { TodoFilter } from '../today/todo';
import type { Dispatch, SetStateAction } from 'react';
import type { SaveChange } from '../forms';
import type { WorkspaceMeta } from '../profiles';
import type { DayPage } from '../journal/useDayPage';

export type TodayData = {
    date: string;
    empty: boolean;
    tasks: Todo[];
    events: Event[];
    payments: Due[];
    overdue: Due[];
    spent: number;
    income: number;
};

export type AccountWithBalance = Account & { balance: number };
export type AgendaEntry = Event & { on: string };

export type BookData = {
    today: string;
    settings: Settings;
    todayData: TodayData;
    accounts: AccountWithBalance[];
    transactions: Transaction[];
    recurring: Recurring[];
    todos: Todo[];
    checklists: Checklist[];
    events: Event[];
    agenda: AgendaEntry[];
    notes: Note[];
    journal: JournalEntry[];
    yearSummary: YearSummary;
};

/**
 * The parts of the book that load on their own.
 */
export type BookPart = Exclude<keyof BookData, 'today'>;
export type BookParts = Record<BookPart, 'loading' | 'failed' | 'ready'>;

export type SubPageKey = 'today' | 'schedule' | 'notes' | 'money' | 'moneyPage' | 'journal';
/**
 * The pages of Today, each with its own address.
 */
export const TODAY_PAGES = [
    { to: '/', label: 'Today', tab: 'Overview' },
    { to: '/tasks', label: 'To-do', tab: 'To-do' },
    { to: '/checklists', label: 'Checklists', tab: 'Checklists' },
];
/**
 * The pages of Money, each with its own address.
 */
export const MONEY_PAGES = [
    { to: '/money', label: 'Money', tab: 'Ledger' },
    { to: '/money/month', label: 'Month', tab: 'Month' },
    { to: '/money/recurring', label: 'Recurring', tab: 'Recurring' },
    { to: '/money/accounts', label: 'Accounts', tab: 'Accounts' },
];
/**
 * The open page of the chapters whose pages have addresses.
 */
export type SubPagesState = Record<'today' | 'moneyPage', number>;
export type ViewportMode = 'pc' | 'tablet' | 'phone';
export type DashRange = 'month' | '3m' | 'year' | 'all' | 'custom';

export type SpreadProps = {
    tabIndex: number;
    mode: ViewportMode;
    data: BookData;
    parts: BookParts;
    journal: DayPage; // The day that Journal shows.
    onRetry: () => void;
    meta: WorkspaceMeta;
    profileName: string;
    subPages: SubPagesState;
    onSubPageTurn: (key: SubPageKey, delta: number) => void;
    agendaFrom: string; // Empty for today.
    onChangeAgendaFrom: (iso: string) => void;
    onOpenModal: (req: ModalRequest) => void;
    onLoadSample: () => void;
    onMarkBillPaid: (due: Due) => void;
    onDeleteRecurring: (id: string) => void;
    onToggleTask: (todo: Todo) => void;
    onDeleteTask: (id: string) => void;
    onSave: SaveChange;
    onDeleteEvent: (id: string) => void;
    onToggleNotePin: (note: Note) => void;
    onDeleteNote: (id: string) => void;
    onReorderNote: (draggedId: string, targetId: string | null, targetPinned: boolean) => void;
    onDeleteTransaction: (id: string) => void;
    // Filters shared by both pages.
    selectedAccount: string;
    onSelectAccount: (accId: string) => void;
    dashRange: DashRange;
    onChangeDashRange: (r: DashRange) => void;
    dashFrom: string;
    dashTo: string;
    onChangeDashFrom: (iso: string) => void;
    onChangeDashTo: (iso: string) => void;
    moneyMonth: string;
    onChangeMoneyMonth: (ym: string) => void;
    moneyKind: string;
    onChangeMoneyKind: (kind: string) => void;
    moneyCategory: string;
    onChangeMoneyCategory: (cat: string) => void;
    noteSearch: string;
    onChangeNoteSearch: (q: string) => void;
    todoFilter: TodoFilter;
    setTodoFilter: Dispatch<SetStateAction<TodoFilter>>;
    overviewMonth: string;
    setOverviewMonth: Dispatch<SetStateAction<string>>;
    sheet: BookSpread & { skipped: number }; // What is open, and the pages of its section before the half it is in.
    sheetCount: number; // Spreads of the open section.
};
