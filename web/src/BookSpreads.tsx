import { useCallback, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { billList, dueBetween, type Due, type YearSummary } from '../../shared/budget';
import { addMonths, monthRange } from '../../shared/dates';
import { CURRENCIES, formatMoney, type Currency } from '../../shared/money';
import {
    type Account,
    type Checklist,
    type Event,
    type Note,
    type Recurring,
    type Settings,
    type Todo,
    type Transaction,
} from '../../shared/schemas';
import {
    BookDateField,
    MONTHS_LONG,
    MONTHS_SHORT,
    STICKY_COLORS,
    TYPE_CATEGORIES,
    displayLabel,
    formatDisplayDate,
    formatDisplayTime,
    iconForAccount,
    iconForCategory,
    type DropdownOption,
    type ModalRequest,
} from './BookModal';
import { EditIcon, MoveIcon, PinIcon, TrashIcon } from './icons';
import type { Profile, WorkspaceMeta } from './profiles';
import { checklistPages } from './checklists';
import { holdRowFocus, moveInList } from './focus';
import type { SaveChange } from './forms';
import { accountPages, monthPages, recurringPages } from './moneyPages';
import { TaskRow, tasksInOrder, TODO_FILTERS, todoPages, type TodoFilter } from './todo';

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
    yearSummary: YearSummary;
};

/** The parts of the book that load on their own. */
export type BookPart = Exclude<keyof BookData, 'today'>;
export type BookParts = Record<BookPart, 'loading' | 'failed' | 'ready'>;

export type SubPageKey = 'today' | 'schedule' | 'pinnedNotes' | 'notes' | 'money' | 'moneyPage';
/** The pages of Today, each with its own address. */
export const TODAY_PAGES = [
    { to: '/', label: 'Today' },
    { to: '/tasks', label: 'To-do' },
    { to: '/checklists', label: 'Checklists' },
];
/** The pages of Money, each with its own address. */
export const MONEY_PAGES = [
    { to: '/money', label: 'Money' },
    { to: '/money/month', label: 'Month' },
    { to: '/money/recurring', label: 'Recurring' },
    { to: '/money/accounts', label: 'Accounts' },
];
export type SubPagesState = Record<SubPageKey, number>;
export type ViewportMode = 'pc' | 'tablet' | 'phone';
export type DashRange = 'month' | '3m' | 'year' | 'all' | 'custom';

/**
 * Compact sub-page pager (`< 1/2 >`) that triggers realistic paper-curl sub-page turns.
 * @param props - Section key, zero-based page, total pages, accessible label, and turn callback.
 * @returns Inline pager or null when everything fits on 1 page.
 */
function InlinePager({
    pageKey,
    safePage,
    pages,
    label,
    onSubPageTurn,
}: {
    pageKey: SubPageKey;
    safePage: number;
    pages: number;
    label: string;
    onSubPageTurn: (key: SubPageKey, delta: number) => void;
}) {
    if (pages <= 1) return null;
    return (
        <div
            data-test={`pager-${pageKey}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-1 py-0.5"
        >
            <button
                type="button"
                data-test={`subpage-prev-${pageKey}`}
                disabled={safePage === 0}
                aria-label={`Previous ${label}`}
                className="cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-bold disabled:opacity-35"
                onClick={() => onSubPageTurn(pageKey, -1)}
            >
                ‹
            </button>
            <span className="font-mono text-[10.5px] font-semibold text-[var(--ink-muted)]">
                {safePage + 1}/{pages}
            </span>
            <button
                type="button"
                data-test={`subpage-next-${pageKey}`}
                disabled={safePage + 1 >= pages}
                aria-label={`Next ${label}`}
                className="cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-bold disabled:opacity-35"
                onClick={() => onSubPageTurn(pageKey, 1)}
            >
                ›
            </button>
        </div>
    );
}

/**
 * Formats a YYYY-MM month key (or 'all') into a human-readable month heading.
 * @param ym - Month key or 'all'.
 * @returns Formatted month label.
 */
export function formatMonthLabel(ym: string): string {
    if (ym === 'all') return 'All Months';
    const [y, m] = ym.split('-').map(Number);
    return `${MONTHS_LONG[(m - 1) % 12]} ${y}`;
}

/**
 * Shifts a YYYY-MM month key by delta months.
 * @param ym - Current month key or 'all'.
 * @param today - Fallback ISO date when ym is 'all'.
 * @param delta - Month offset (-1 or +1).
 * @returns Next YYYY-MM month string.
 */
export function shiftMonthKey(ym: string, today: string, delta: number): string {
    const base = ym === 'all' ? today.slice(0, 7) : ym;
    return addMonths(`${base}-01`, delta).slice(0, 7);
}

/**
 * Renders the Journal Profile & Currency book dropdown menu used in PC and Spiral Pad headers.
 * @param props - Profiles, active workspace id, current currency, open state, and action callbacks.
 * @returns Book-styled profile switcher dropdown.
 */
export function ProfileDropdown({
    profiles,
    workspace,
    currency,
    isOpen,
    onToggle,
    onSwitchProfile,
    onChangeCurrency,
    onNewProfile,
    onClearWorkspace,
}: {
    profiles: Profile[];
    workspace: string;
    currency: Currency;
    isOpen: boolean;
    onToggle: () => void;
    onSwitchProfile: (id: string) => void;
    onChangeCurrency: (next: Currency) => void;
    onNewProfile: () => void;
    onClearWorkspace: () => void;
}) {
    const current = profiles.find((p) => p.id === workspace)!;

    return (
        <div className="relative min-w-0 max-w-[150px] sm:max-w-[205px]">
            <button
                type="button"
                data-test="profile-trigger"
                aria-label={`Journal profile: ${current.name}`}
                aria-expanded={isOpen}
                className="book-dd-trigger w-full text-xs sm:text-sm"
                onClick={(ev) => {
                    ev.stopPropagation();
                    onToggle();
                }}
            >
                <span className="flex min-w-0 items-center gap-1.5 truncate">
                    <span className="shrink-0" aria-hidden>
                        {current.icon}
                    </span>
                    <span className="truncate">{current.name}</span>
                </span>
                <svg
                    className="dd-chev h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                >
                    <path d="m6 9 6 6 6-6" />
                </svg>
            </button>
            {isOpen && (
                <div
                    data-test="profile-menu"
                    className="book-dd-menu book-dd-menu-profile"
                    onClick={(ev) => ev.stopPropagation()}
                >
                    {profiles.map((prof) => (
                        <button
                            key={prof.id}
                            type="button"
                            data-test={`profile-option-${prof.id}`}
                            className={`book-dd-option ${prof.id === workspace ? 'selected' : ''}`}
                            onClick={() => onSwitchProfile(prof.id)}
                        >
                            <span className="flex items-center gap-2 whitespace-nowrap">
                                <span className="inline-flex w-5 shrink-0 justify-center" aria-hidden>
                                    {prof.icon}
                                </span>
                                <span>{prof.name}</span>
                            </span>
                            {prof.id === workspace && <span className="text-xs font-bold">✓</span>}
                        </button>
                    ))}

                    <div className="mt-1 border-t border-[var(--paper-border)] px-2 pt-2 pb-1">
                        <p className="mb-1 text-[9.5px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                            Currency
                        </p>
                        <div role="group" aria-describedby="currency-note" className="grid grid-cols-4 gap-1">
                            {CURRENCIES.map((cur) => (
                                <button
                                    key={cur}
                                    type="button"
                                    data-test={`currency-${cur}`}
                                    aria-pressed={currency === cur}
                                    className={`cursor-pointer rounded-md border py-1 font-mono text-[10.5px] font-bold ${currency === cur ? 'text-white' : ''}`}
                                    style={
                                        currency === cur
                                            ? { background: 'var(--accent-btn)', borderColor: 'var(--accent-btn)' }
                                            : {
                                                  background: 'var(--paper-card)',
                                                  borderColor: 'var(--paper-border)',
                                                  color: 'var(--ink)',
                                              }
                                    }
                                    onClick={() => onChangeCurrency(cur)}
                                >
                                    {cur}
                                </button>
                            ))}
                        </div>
                        <p id="currency-note" className="mt-1 text-[10px] text-[var(--ink-muted)]">
                            Only the sign changes. Amounts are not converted.
                        </p>
                    </div>

                    <button
                        type="button"
                        data-test="new-profile-btn"
                        className="book-dd-add whitespace-nowrap"
                        onClick={onNewProfile}
                    >
                        <span aria-hidden>＋</span>
                        <span>New Journal Profile</span>
                    </button>
                    <button
                        type="button"
                        data-test="clear-workspace-btn"
                        className="mt-3 flex w-full cursor-pointer items-center gap-2 border-t border-[var(--paper-border)] px-2.5 pt-2.5 pb-1.5 text-left text-[11.5px] font-semibold text-[var(--danger-ink)] hover:bg-rose-500/10"
                        onClick={onClearWorkspace}
                    >
                        <span aria-hidden>🗑️</span>
                        <span>Clear Workspace Data</span>
                    </button>
                </div>
            )}
        </div>
    );
}

/**
 * Pastel sticky-note card with washi tape, pushpin button, edit/delete actions, and drag-reorder support.
 * @param props - Note item, resolved color index, and interaction callbacks.
 * @returns Sticky note article.
 */
function StickyNoteCard({
    note,
    colorIdx,
    onTogglePin,
    onEdit,
    onDelete,
    onDragStart,
    onDropOnNote,
    onMove,
}: {
    note: Note;
    colorIdx: number;
    onTogglePin: (note: Note) => void;
    onEdit: (note: Note, colorIdx: number) => void;
    onDelete: (id: string) => void;
    onDragStart: (id: string) => void;
    onDropOnNote: (targetId: string, targetPinned: boolean) => void;
    onMove: (note: Note, step: -1 | 1) => void;
}) {
    const color = STICKY_COLORS[colorIdx % STICKY_COLORS.length];
    const [isOpen, setIsOpen] = useState(false);
    const [isCut, setIsCut] = useState(false);

    // Whether the text is cut depends on the width of the card, which changes with the window.
    const watchText = useCallback((text: HTMLParagraphElement) => {
        const watcher = new ResizeObserver(() => setIsCut(text.scrollHeight > text.clientHeight + 1));
        watcher.observe(text);
        return () => watcher.disconnect();
    }, []);

    return (
        <article
            draggable
            data-test="sticky-note"
            data-note-id={note.id}
            onDragStart={() => onDragStart(note.id)}
            onDragOver={(ev) => ev.preventDefault()}
            onDrop={(ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                onDropOnNote(note.id, note.pinned);
            }}
            className="sticker flex min-w-0 cursor-grab flex-col p-3 active:cursor-grabbing"
            style={{
                background: color.bg,
                border: `1.5px solid ${color.border}`,
                color: color.ink,
                transform: `rotate(${color.tilt})`,
            }}
        >
            <span className="washi-tape" aria-hidden />
            <div className="mb-1 flex items-start justify-between gap-1.5">
                <h4 className="min-w-0 truncate font-serif text-[13px] leading-snug font-bold">{note.title}</h4>
                <button
                    type="button"
                    data-test={`pin-note-${note.id}`}
                    aria-label={`Pin ${note.title}`}
                    aria-pressed={note.pinned}
                    title={note.pinned ? 'Pinned — click to unpin' : 'Pin to top'}
                    className={`pin-tack shrink-0 ${note.pinned ? 'is-pinned' : 'is-unpinned'}`}
                    onClick={() => onTogglePin(note)}
                >
                    <PinIcon pinned={note.pinned} />
                </button>
            </div>
            <p
                key={note.body}
                ref={watchText}
                className={`sticker-body text-xs leading-snug break-words whitespace-pre-line opacity-90 ${isOpen ? 'is-open' : ''}`}
            >
                {note.body}
            </p>
            <div className="mb-2">
                {(isCut || isOpen) && (
                    <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={`${isOpen ? 'Show less of' : 'Read more of'} ${note.title}`}
                        className="min-h-6 cursor-pointer text-[11px] font-bold underline"
                        onClick={() => setIsOpen(!isOpen)}
                    >
                        {isOpen ? 'Show less' : 'Read more'}
                    </button>
                )}
            </div>
            <div className="mt-auto flex items-center justify-between pt-0.5">
                <div className="flex items-center gap-1">
                    {([-1, 1] as const).map((step) => (
                        <button
                            key={step}
                            type="button"
                            data-test={`${step < 0 ? 'up' : 'down'}-note-${note.id}`}
                            aria-label={`Move ${note.title} ${step < 0 ? 'up' : 'down'}`}
                            title={step < 0 ? 'Move up, or drag the note' : 'Move down, or drag the note'}
                            className="icon-action-sticky"
                            onClick={(ev) => {
                                const keepRow = holdRowFocus();
                                flushSync(() => onMove(note, step));
                                ev.currentTarget.focus();
                                keepRow(); // the note may have gone to another page
                            }}
                        >
                            <MoveIcon isDown={step > 0} />
                        </button>
                    ))}
                </div>
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        data-test={`edit-note-${note.id}`}
                        aria-label={`Edit ${note.title}`}
                        title="Edit"
                        className="icon-action-sticky"
                        onClick={() => onEdit(note, colorIdx)}
                    >
                        <EditIcon />
                    </button>
                    <button
                        type="button"
                        data-test={`del-note-${note.id}`}
                        aria-label={`Delete ${note.title}`}
                        title="Delete"
                        className="icon-action-sticky icon-action-sticky-danger"
                        onClick={() => onDelete(note.id)}
                    >
                        <TrashIcon />
                    </button>
                </div>
            </div>
        </article>
    );
}

/**
 * Custom compact ledger filter dropdown for Chapter 5 (Money).
 * @param props - Filter key, label, options, current value, open dropdown state, and callbacks.
 * @returns Book-themed filter dropdown.
 */
function MoneyFilterDropdown({
    which,
    label,
    options,
    value,
    openWhich,
    onToggle,
    onPick,
}: {
    which: 'type' | 'category';
    label: string;
    options: DropdownOption[];
    value: string;
    openWhich: 'type' | 'category' | null;
    onToggle: (w: 'type' | 'category') => void;
    onPick: (val: string) => void;
}) {
    const isOpen = openWhich === which;
    const activeOpt = options.find((o) => o.value === value)!;
    const alignClass = which === 'category' ? 'book-dd-menu-right' : 'book-dd-menu-left';

    return (
        <div
            className="relative min-w-0 flex-1"
            onKeyDown={(ev) => {
                if (ev.key === 'Escape' && isOpen) {
                    onToggle(which);
                    ev.currentTarget.querySelector('button')!.focus();
                }
                moveInList(ev, isOpen, () => onToggle(which));
            }}
        >
            <p
                id={`label-filter-${which}`}
                className="mb-1 text-[9.5px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]"
            >
                {label}
            </p>
            <button
                type="button"
                data-test={`money-filter-${which}`}
                aria-labelledby={`label-filter-${which} value-filter-${which}`}
                aria-expanded={isOpen}
                className="book-dd-trigger w-full !rounded-lg !px-2.5 !py-1.5 text-xs"
                onClick={(ev) => {
                    ev.stopPropagation();
                    onToggle(which);
                }}
            >
                <span className="flex min-w-0 items-center gap-1.5 truncate">
                    <span className="inline-flex w-5 shrink-0 justify-center" aria-hidden>
                        {activeOpt.icon}
                    </span>
                    <span id={`value-filter-${which}`} className="truncate">
                        {activeOpt.label}
                    </span>
                </span>
                <svg
                    className="dd-chev h-3.5 w-3.5 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                >
                    <path d="m6 9 6 6 6-6" />
                </svg>
            </button>
            {isOpen && (
                <div
                    data-test={`money-menu-${which}`}
                    className={`book-dd-menu ${alignClass} book-dd-menu-filter`}
                    onClick={(ev) => ev.stopPropagation()}
                >
                    {options.map((opt) => (
                        <button
                            key={opt.value}
                            type="button"
                            data-test={`money-opt-${which}-${opt.value}`}
                            data-choice
                            aria-current={opt.value === value}
                            className={`book-dd-option ${opt.value === value ? 'selected' : ''}`}
                            onClick={() => onPick(opt.value)}
                        >
                            <span className="flex items-center gap-2 whitespace-nowrap">
                                <span className="inline-flex w-5 shrink-0 justify-center" aria-hidden>
                                    {opt.icon}
                                </span>
                                <span>{opt.label}</span>
                            </span>
                            {opt.value === value && <span className="text-xs font-bold">✓</span>}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

export type SpreadProps = {
    tabIndex: number;
    mode: ViewportMode;
    data: BookData;
    parts: BookParts;
    onRetry: () => void;
    meta: WorkspaceMeta;
    profileName: string;
    subPages: SubPagesState;
    onSubPageTurn: (key: SubPageKey, delta: number) => void;
    agendaFrom: string; // empty for today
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
    // Shared interactive filter state across PC left/right halves and Spiral Pad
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
};

/**
 * Builds the Left Page and Right Page React nodes for any of the 5 chapters, matching the approved preview 1:1.
 * @param props - Active chapter index, viewport mode, workspace data, filters, and CRUD handlers.
 * @returns `{ left, right }` spread fragments.
 */
export function useChapterSpread(props: SpreadProps): {
    left: ReactNode;
    right: ReactNode;
} {
    const {
        tabIndex,
        mode,
        data,
        parts,
        onRetry,
        meta,
        profileName,
        subPages,
        onSubPageTurn,
        agendaFrom,
        onChangeAgendaFrom,
        onOpenModal,
        onLoadSample,
        onMarkBillPaid,
        onDeleteRecurring,
        onToggleTask,
        onDeleteTask,
        onSave,
        onDeleteEvent,
        onToggleNotePin,
        onDeleteNote,
        onReorderNote,
        onDeleteTransaction,
        selectedAccount,
        onSelectAccount,
        dashRange,
        onChangeDashRange,
        dashFrom,
        dashTo,
        onChangeDashFrom,
        onChangeDashTo,
        moneyMonth,
        onChangeMoneyMonth,
        moneyKind,
        onChangeMoneyKind,
        moneyCategory,
        onChangeMoneyCategory,
        noteSearch,
        onChangeNoteSearch,
    } = props;

    const [openDate, setOpenDate] = useState<string | null>(null);
    const [openMoneyDd, setOpenMoneyDd] = useState<'type' | 'category' | null>(null);
    const [todoFilter, setTodoFilter] = useState<TodoFilter>('All');
    const [renamingList, setRenamingList] = useState<Checklist>();
    const [overviewMonth, setOverviewMonth] = useState(data.today.slice(0, 7));
    const [editingAccount, setEditingAccount] = useState<AccountWithBalance>();
    const [draggedNoteId, setDraggedNoteId] = useState<string | null>(null);

    const currency = data.settings.currency;
    const isReady = (...needed: BookPart[]) => needed.every((part) => parts[part] === 'ready');
    // An amount is shown only once everything it is made of is known, and the currency with it.
    const fmt = (cents: number, ...needed: BookPart[]) =>
        isReady('settings', ...needed) ? formatMoney(cents, currency) : '…';

    /**
     * Stands in for a list that is not there yet, so that the page never calls it empty before it knows.
     * @param needed - Parts of the book that the list is made of.
     * @returns What to show in its place, or nothing once all of them have loaded.
     */
    const waitFor = (...needed: BookPart[]) => {
        if (isReady(...needed)) return null;
        if (needed.every((part) => parts[part] !== 'failed')) {
            return (
                <p data-test="part-loading" className="py-2 text-center text-xs text-[var(--ink-muted)]">
                    Loading…
                </p>
            );
        }
        return (
            <p data-test="part-failed" className="py-2 text-center text-xs text-[var(--error-ink)]">
                This could not be loaded.{' '}
                <button type="button" className="cursor-pointer font-semibold underline" onClick={onRetry}>
                    Try again
                </button>
            </p>
        );
    };
    const currentYm = data.today.slice(0, 7);
    const accById = new Map(data.accounts.map((a) => [a.id, a]));

    // -------------------------------------------------------------------------
    // CHAPTER 01: TODAY (Overview & Bills | Tasks & Schedule)
    // -------------------------------------------------------------------------
    if (tabIndex === 0) {
        const monthExp = data.transactions.filter((t) => t.kind === 'expense' && t.date.startsWith(currentYm));
        const catSums = new Map<string, number>();
        for (const tx of monthExp) catSums.set(tx.category, (catSums.get(tx.category) ?? 0) + tx.amount);
        const topCatEntry = [...catSums.entries()].sort((a, b) => b[1] - a[1])[0];
        const topCatText = topCatEntry
            ? `${displayLabel(topCatEntry[0])} highest`
            : isReady('transactions')
              ? 'No expenses yet'
              : '…';
        const incCount = data.transactions.filter((t) => t.kind === 'income' && t.date.startsWith(currentYm)).length;

        const recById = new Map(data.recurring.map((r) => [r.id, r]));
        const bills = billList(data, data.today);
        const overdueCount = bills.filter((b) => b.state === 'overdue').length;
        const unpaidCount = bills.filter((b) => b.state === 'coming' || b.state === 'later').length;

        const todayHead = (title: string) => (
            <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2">
                <h2 className="truncate font-serif text-base font-bold tracking-tight">{title}</h2>
                <InlinePager
                    pageKey="today"
                    safePage={subPages.today}
                    pages={TODAY_PAGES.length}
                    label="page of Today"
                    onSubPageTurn={onSubPageTurn}
                />
            </div>
        );
        const taskActions = {
            onToggle: onToggleTask,
            onEdit: (todo: Todo) => onOpenModal({ type: 'task', editing: todo }),
            onDelete: onDeleteTask,
        };

        // One that is ticked today stays, so that a wrong tick can be undone on the spot.
        const dueTasks = tasksInOrder(
            data.todos.filter(({ due, done }) => due && (done ? due === data.today : due <= data.today)),
        );
        const visibleTasks = dueTasks.slice(0, mode === 'pc' ? 5 : 4);
        const todayEvents = data.todayData.events.slice(0, mode === 'pc' ? 4 : 3);

        const kpiStrip = (
            <div className="mb-2.5 grid auto-rows-fr grid-cols-2 gap-2.5">
                <div
                    data-test="kpi-spent"
                    className="journal-card min-w-0 rounded-xl border-l-4 p-2.5"
                    style={{ borderLeftColor: 'var(--negative)' }}
                >
                    <p className="truncate text-[10px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                        Spent This Month
                    </p>
                    <p className="mt-0.5 truncate font-mono text-sm font-bold whitespace-nowrap text-[var(--negative)] sm:text-base">
                        {fmt(data.todayData.spent, 'todayData')}
                    </p>
                    <p className="truncate text-[11px] text-[var(--ink-muted)]">{topCatText}</p>
                </div>
                <div
                    data-test="kpi-received"
                    className="journal-card min-w-0 rounded-xl border-l-4 p-2.5"
                    style={{ borderLeftColor: 'var(--positive)' }}
                >
                    <p className="truncate text-[10px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                        Received
                    </p>
                    <p className="mt-0.5 truncate font-mono text-sm font-bold whitespace-nowrap text-[var(--positive)] sm:text-base">
                        {fmt(data.todayData.income, 'todayData')}
                    </p>
                    <p className="truncate text-[11px] text-[var(--ink-muted)]">
                        {isReady('transactions') ? incCount : '…'} income {incCount === 1 ? 'entry' : 'entries'}
                    </p>
                </div>
            </div>
        );

        const billsCard = (
            <section data-test="bills-card" className="journal-card flex min-h-0 flex-1 flex-col rounded-xl p-3">
                <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-1.5">
                    <div className="flex min-w-0 items-center gap-1.5">
                        <h3 className="truncate font-serif text-sm font-bold sm:text-base">Bills Needing Action</h3>
                        {isReady('recurring', 'transactions') &&
                            bills.length > 0 &&
                            (overdueCount > 0 ? (
                                <span
                                    className="shrink-0 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10.5px] font-semibold"
                                    style={{ color: 'var(--danger-ink)' }}
                                >
                                    {overdueCount} Overdue
                                </span>
                            ) : unpaidCount > 0 ? (
                                <span
                                    className="shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
                                    style={{ background: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
                                >
                                    {unpaidCount} Upcoming
                                </span>
                            ) : (
                                <span
                                    className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-semibold"
                                    style={{ color: 'var(--positive)' }}
                                >
                                    All Paid ✓
                                </span>
                            ))}
                    </div>
                    <button
                        type="button"
                        data-test="open-bill-modal"
                        className="shrink-0 cursor-pointer rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2 py-0.5 text-[11px] font-semibold"
                        onClick={() => onOpenModal({ type: 'bill' })}
                    >
                        + Recurring
                    </button>
                </div>
                <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
                    {waitFor('recurring', 'transactions') ? (
                        waitFor('recurring', 'transactions')
                    ) : bills.length > 0 ? (
                        bills.map((bill) => {
                            const rule = recById.get(bill.recurringId)!;
                            return (
                                <div
                                    key={`${bill.recurringId}-${bill.due}`}
                                    data-test="bill-row"
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--paper-border)] px-2.5 py-1.5"
                                >
                                    <div className="min-w-0">
                                        <div className="flex min-w-0 items-center gap-1.5">
                                            <p className="truncate text-xs font-semibold sm:text-[13px]">{bill.name}</p>
                                            {bill.state === 'overdue' && (
                                                <span
                                                    className="shrink-0 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold"
                                                    style={{ color: 'var(--danger-ink)' }}
                                                >
                                                    Overdue
                                                </span>
                                            )}
                                        </div>
                                        <p className="truncate font-mono text-[10.5px] text-[var(--ink-muted)]">
                                            {bill.state === 'ended' ? 'Ended' : 'Due'} {bill.due} ·{' '}
                                            {displayLabel(rule.every)}
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap items-center justify-end gap-1">
                                        <span className="mr-0.5 font-mono text-xs font-bold whitespace-nowrap">
                                            {fmt(bill.amount)}
                                        </span>
                                        {bill.paid ? (
                                            <span data-test="stamp-paid" className="stamp-paid">
                                                PAID ✓
                                            </span>
                                        ) : bill.state === 'ended' ? null : (
                                            <button
                                                type="button"
                                                data-test={`pay-bill-${bill.recurringId}`}
                                                aria-label={`Mark Paid: ${bill.name} of ${bill.due}`}
                                                className="cursor-pointer rounded-lg px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-white"
                                                style={{ background: 'var(--accent-btn)' }}
                                                onClick={() => onMarkBillPaid(bill)}
                                            >
                                                Mark Paid
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            data-test={`edit-bill-${rule.id}`}
                                            aria-label={`Edit ${bill.name}`}
                                            title="Edit"
                                            className="icon-action"
                                            onClick={() => onOpenModal({ type: 'bill', editing: rule })}
                                        >
                                            <EditIcon />
                                        </button>
                                        <button
                                            type="button"
                                            data-test={`del-bill-${rule.id}`}
                                            aria-label={`Delete ${bill.name}`}
                                            title="Delete"
                                            className="icon-action icon-action-danger"
                                            onClick={() => onDeleteRecurring(rule.id)}
                                        >
                                            <TrashIcon />
                                        </button>
                                    </div>
                                </div>
                            );
                        })
                    ) : (
                        <p className="py-3 text-center text-xs text-[var(--ink-muted)]">
                            No recurring bills — click + Recurring.
                        </p>
                    )}
                </div>
            </section>
        );

        const tasksCard = (
            <section data-test="tasks-card" className="journal-card flex flex-col rounded-xl p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="font-serif text-sm font-bold sm:text-base">Due Tasks</h3>
                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            data-test="open-task-modal"
                            className="cursor-pointer rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2 py-0.5 text-[11px] font-semibold"
                            onClick={() => onOpenModal({ type: 'task' })}
                        >
                            + Task
                        </button>
                        <button
                            type="button"
                            data-test="open-tx-modal"
                            className="cursor-pointer rounded-lg px-2 py-0.5 text-[11px] font-semibold text-white shadow-xs"
                            style={{ background: 'var(--accent-btn)' }}
                            onClick={() => onOpenModal({ type: 'tx' })}
                        >
                            + Tx
                        </button>
                    </div>
                </div>
                <div className="space-y-1.5">
                    {waitFor('todos') ? (
                        waitFor('todos')
                    ) : visibleTasks.length > 0 ? (
                        visibleTasks.map((todo) => (
                            <TaskRow key={todo.id} todo={todo} today={data.today} {...taskActions} />
                        ))
                    ) : (
                        <p className="py-2 text-center text-xs text-[var(--ink-muted)]">
                            No open tasks are due — click + Task.
                        </p>
                    )}
                </div>
                {data.todos.length > visibleTasks.length && (
                    <button
                        type="button"
                        data-test="see-all-tasks"
                        className="mt-2 cursor-pointer self-start text-xs font-semibold text-[var(--accent-ink)] underline"
                        onClick={() => onSubPageTurn('today', 1)}
                    >
                        See all {data.todos.length}
                    </button>
                )}
            </section>
        );

        const schedCard = (
            <section data-test="today-schedule-card" className="journal-card rounded-xl p-3">
                <div className="mb-2 flex items-center justify-between">
                    <h3 className="font-serif text-sm font-bold sm:text-base">On Today&apos;s Schedule</h3>
                    <button
                        type="button"
                        data-test="open-ev-modal"
                        className="cursor-pointer rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2 py-0.5 text-[11px] font-semibold"
                        onClick={() => onOpenModal({ type: 'ev' })}
                    >
                        + Event
                    </button>
                </div>
                <div className="space-y-1.5">
                    {waitFor('todayData') ? (
                        waitFor('todayData')
                    ) : todayEvents.length > 0 ? (
                        todayEvents.map((ev) => (
                            <div
                                key={ev.id}
                                data-test="today-event-row"
                                className="flex items-center gap-2 rounded-lg border border-[var(--paper-border)] px-2.5 py-1.5"
                            >
                                <span
                                    className="shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold whitespace-nowrap"
                                    style={{ background: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
                                >
                                    {formatDisplayTime(ev.time)}
                                </span>
                                <span className="min-w-0 flex-1 truncate text-xs font-medium sm:text-[13px]">
                                    {ev.title}
                                </span>
                                {ev.repeat !== 'none' && (
                                    <span className="shrink-0 rounded-full border border-[var(--paper-border)] px-1.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
                                        {displayLabel(ev.repeat)}
                                    </span>
                                )}
                                <button
                                    type="button"
                                    data-test={`edit-ev-${ev.id}`}
                                    aria-label={`Edit ${ev.title}`}
                                    title="Edit"
                                    className="icon-action"
                                    onClick={() => onOpenModal({ type: 'ev', editing: ev })}
                                >
                                    <EditIcon />
                                </button>
                                <button
                                    type="button"
                                    data-test={`del-ev-${ev.id}`}
                                    aria-label={`Delete ${ev.title}`}
                                    title="Delete"
                                    className="icon-action icon-action-danger"
                                    onClick={() => onDeleteEvent(ev.id)}
                                >
                                    <TrashIcon />
                                </button>
                            </div>
                        ))
                    ) : (
                        <p className="py-2 text-center text-xs text-[var(--ink-muted)]">No events scheduled.</p>
                    )}
                </div>
            </section>
        );

        const emptyBanner =
            data.todayData.empty && Object.values(parts).every((state) => state === 'ready') ? (
                <div
                    data-test="empty-banner"
                    className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2"
                >
                    <span className="text-xs font-medium text-[var(--accent-ink)]">
                        Fresh journal — add your own entries or load sample pages.
                    </span>
                    <button
                        type="button"
                        data-test="load-sample"
                        className="shrink-0 cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold text-white"
                        style={{ background: 'var(--accent-btn)' }}
                        onClick={onLoadSample}
                    >
                        Load sample data
                    </button>
                </div>
            ) : null;

        if (subPages.today === 1) {
            const pages = todoPages({
                todos: data.todos,
                today: data.today,
                filter: todoFilter,
                waiting: waitFor('todos'),
                filterBar: (
                    <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2">
                        <div className="flex gap-1">
                            {TODO_FILTERS.map((name) => (
                                <button
                                    key={name}
                                    type="button"
                                    data-test={`todo-filter-${name.toLowerCase()}`}
                                    aria-pressed={todoFilter === name}
                                    className="min-h-6 cursor-pointer rounded-full border border-[var(--paper-border)] bg-[var(--paper-card)] px-3 py-0.5 text-xs font-semibold aria-pressed:border-[var(--accent-btn)] aria-pressed:bg-[var(--accent-btn)] aria-pressed:text-white"
                                    onClick={() => setTodoFilter(name)}
                                >
                                    {name}
                                </button>
                            ))}
                        </div>
                        <button
                            type="button"
                            data-test="open-task-modal"
                            className="cursor-pointer rounded-lg bg-[var(--accent-btn)] px-3 py-1 text-xs font-semibold text-white shadow-xs"
                            onClick={() => onOpenModal({ type: 'task' })}
                        >
                            + Task
                        </button>
                    </div>
                ),
                ...taskActions,
            });
            return {
                left: (
                    <>
                        {todayHead('To-do')}
                        {pages.left}
                    </>
                ),
                right: pages.right,
            };
        }

        if (subPages.today === 2) {
            const pages = checklistPages({
                lists: data.checklists,
                renaming: renamingList,
                waiting: waitFor('checklists'),
                onRename: setRenamingList,
                onSave,
            });
            return {
                left: (
                    <>
                        {todayHead('Checklists')}
                        {pages.left}
                    </>
                ),
                right: pages.right,
            };
        }

        if (mode === 'tablet') {
            return {
                left: (
                    <>
                        {todayHead('Today · Overview & Bills')}
                        {emptyBanner}
                        {kpiStrip}
                        <div className="grid grid-cols-2 items-stretch gap-2.5">
                            {billsCard}
                            {tasksCard}
                        </div>
                    </>
                ),
                right: schedCard,
            };
        }

        return {
            left: (
                <>
                    {todayHead('Today · Overview & Bills')}
                    {emptyBanner}
                    {kpiStrip}
                    {billsCard}
                </>
            ),
            right: (
                <>
                    <div className="mb-2.5">{tasksCard}</div>
                    {schedCard}
                </>
            ),
        };
    }

    // -------------------------------------------------------------------------
    // CHAPTER 02: DASHBOARD (Overview & Accounts | Spending Breakdown)
    // -------------------------------------------------------------------------
    if (tabIndex === 1) {
        const pickedAccount = accById.get(selectedAccount); // none for "all", or once another window has deleted it
        const validAccFilter = pickedAccount ? selectedAccount : 'all';
        const curMonthBounds = monthRange(currentYm);
        const threeMonthsStart = `${addMonths(`${currentYm}-01`, -2).slice(0, 7)}-01`;
        const yearStr = data.today.slice(0, 4);
        const billsThisYear = data.recurring.filter(
            (rule) =>
                rule.kind === 'expense' &&
                dueBetween({ recurring: [rule], transactions: [] }, `${yearStr}-01-01`, `${yearStr}-12-31`).length > 0,
        ).length;

        let fromBound = '';
        let toBound = '';
        let rangeLabel = 'All Time';
        if (dashRange === 'month') {
            fromBound = curMonthBounds.from;
            toBound = curMonthBounds.to;
            rangeLabel = formatMonthLabel(currentYm);
        } else if (dashRange === '3m') {
            fromBound = threeMonthsStart;
            toBound = curMonthBounds.to;
            rangeLabel = 'Last 3 Months';
        } else if (dashRange === 'year') {
            fromBound = `${yearStr}-01-01`;
            toBound = `${yearStr}-12-31`;
            rangeLabel = `Full Year ${yearStr}`;
        } else if (dashRange === 'custom') {
            fromBound = dashFrom <= dashTo ? dashFrom : dashTo;
            toBound = dashFrom <= dashTo ? dashTo : dashFrom;
            rangeLabel = `${formatDisplayDate(fromBound)} – ${formatDisplayDate(toBound)}`;
        }

        let totalInc = 0;
        let totalExp = 0;
        const catTotals = new Map<string, number>();
        const expensesInRange: Transaction[] = [];
        const monthlySpend = new Map<string, number>();

        for (const tx of data.transactions) {
            const accMatch = validAccFilter === 'all' || tx.accountId === validAccFilter;
            if (tx.kind === 'expense' && accMatch) {
                const ym = tx.date.slice(0, 7);
                monthlySpend.set(ym, (monthlySpend.get(ym) ?? 0) + tx.amount);
            }
            const inRange = (!fromBound || tx.date >= fromBound) && (!toBound || tx.date <= toBound);
            if (!inRange || !accMatch) continue;
            if (tx.kind === 'income') {
                totalInc += tx.amount;
            } else if (tx.kind === 'expense') {
                totalExp += tx.amount;
                catTotals.set(tx.category, (catTotals.get(tx.category) ?? 0) + tx.amount);
                expensesInRange.push(tx);
            }
        }

        const totalAllBal = data.accounts.reduce((sum, a) => sum + a.balance, 0);
        const netWorth = pickedAccount ? pickedAccount.balance : totalAllBal;
        const cashFlow = totalInc - totalExp;
        const cats = [...catTotals.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([cat, amt]) => ({
                cat,
                amt,
                pct: Math.round((amt / totalExp) * 100),
            }));
        const topExpenses = [...expensesInRange].sort((a, b) => b.amount - a.amount).slice(0, 3);
        const trend = [...monthlySpend.entries()]
            .sort((a, b) => a[0].localeCompare(b[0]))
            .slice(-3)
            .map(([ym, amt]) => {
                const [y, m] = ym.split('-').map(Number);
                return { ym, label: `${MONTHS_SHORT[(m - 1) % 12]} ${String(y).slice(2)}`, amt };
            });
        const maxTrend = Math.max(1, ...trend.map((x) => x.amt));
        const isTablet = mode === 'tablet';

        const rangeOpts: { id: DashRange; label: string }[] = [
            { id: 'month', label: 'This Month' },
            { id: '3m', label: '3 Months' },
            { id: 'year', label: 'This Year' },
            { id: 'all', label: 'All Time' },
            { id: 'custom', label: 'Custom' },
        ];

        return {
            left: (
                <div
                    onClick={() => {
                        if (openDate) setOpenDate(null);
                    }}
                >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap gap-1">
                            <button
                                type="button"
                                data-test="dash-acc-all"
                                aria-pressed={validAccFilter === 'all'}
                                className={`min-h-6 cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${validAccFilter === 'all' ? 'text-white' : ''}`}
                                style={
                                    validAccFilter === 'all'
                                        ? { background: 'var(--accent-btn)', borderColor: 'var(--accent-btn)' }
                                        : { borderColor: 'var(--paper-border)', background: 'var(--paper-card)' }
                                }
                                onClick={() => onSelectAccount('all')}
                            >
                                All
                            </button>
                            {data.accounts.map((acc) => (
                                <button
                                    key={acc.id}
                                    type="button"
                                    data-test={`dash-acc-${acc.id}`}
                                    aria-pressed={validAccFilter === acc.id}
                                    className={`min-h-6 max-w-[120px] cursor-pointer truncate rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${validAccFilter === acc.id ? 'text-white' : ''}`}
                                    style={
                                        validAccFilter === acc.id
                                            ? { background: 'var(--accent-btn)', borderColor: 'var(--accent-btn)' }
                                            : { borderColor: 'var(--paper-border)', background: 'var(--paper-card)' }
                                    }
                                    onClick={() => onSelectAccount(acc.id)}
                                >
                                    {acc.name}
                                </button>
                            ))}
                        </div>
                        <div className="flex flex-wrap gap-1">
                            {rangeOpts.map((r) => (
                                <button
                                    key={r.id}
                                    type="button"
                                    data-test={`dash-range-${r.id}`}
                                    aria-pressed={dashRange === r.id}
                                    className={`min-h-6 cursor-pointer rounded-md border px-2 py-0.5 text-[10px] font-semibold ${dashRange === r.id ? 'text-white' : ''}`}
                                    style={
                                        dashRange === r.id
                                            ? { background: 'var(--accent-btn)', borderColor: 'var(--accent-btn)' }
                                            : {
                                                  borderColor: 'var(--paper-border)',
                                                  background: 'var(--paper-card)',
                                                  color: 'var(--ink-muted)',
                                              }
                                    }
                                    onClick={() => onChangeDashRange(r.id)}
                                >
                                    {r.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {dashRange === 'custom' && (
                        <div className="mb-2 grid grid-cols-2 gap-2 rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] p-2">
                            <BookDateField
                                fieldKey="dashFrom"
                                label="From"
                                value={dashFrom}
                                align="left"
                                openKey={openDate}
                                onToggle={(k) => setOpenDate((cur) => (cur === k ? null : k))}
                                onPick={(iso) => {
                                    onChangeDashFrom(iso);
                                    setOpenDate(null);
                                }}
                            />
                            <BookDateField
                                fieldKey="dashTo"
                                label="To"
                                value={dashTo}
                                align="right"
                                openKey={openDate}
                                onToggle={(k) => setOpenDate((cur) => (cur === k ? null : k))}
                                onPick={(iso) => {
                                    onChangeDashTo(iso);
                                    setOpenDate(null);
                                }}
                            />
                        </div>
                    )}

                    <div
                        className={`mb-2 grid auto-rows-fr gap-2 ${isTablet ? 'grid-cols-2 md:grid-cols-4' : 'grid-cols-2'}`}
                    >
                        <div
                            data-test="dash-net-worth"
                            className="journal-card flex min-w-0 flex-col justify-center rounded-lg px-2.5 py-2"
                        >
                            <p className="truncate text-[9.5px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                                Net Worth
                            </p>
                            <p
                                className="mt-0.5 truncate font-mono text-xs leading-tight font-bold whitespace-nowrap tabular-nums sm:text-[13px]"
                                title={fmt(netWorth, 'accounts')}
                            >
                                {fmt(netWorth, 'accounts')}
                            </p>
                        </div>
                        <div
                            data-test="dash-cash-flow"
                            className="journal-card flex min-w-0 flex-col justify-center rounded-lg px-2.5 py-2"
                        >
                            <p className="truncate text-[9.5px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                                Cash Flow
                            </p>
                            <p
                                className="mt-0.5 truncate font-mono text-xs leading-tight font-bold whitespace-nowrap tabular-nums sm:text-[13px]"
                                style={{ color: cashFlow >= 0 ? 'var(--positive)' : 'var(--negative)' }}
                                title={`${cashFlow >= 0 ? '+' : '-'}${fmt(Math.abs(cashFlow), 'transactions')}`}
                            >
                                {cashFlow >= 0 ? '+' : '-'}
                                {fmt(Math.abs(cashFlow), 'transactions')}
                            </p>
                        </div>
                        <div className="journal-card flex min-w-0 flex-col justify-center rounded-lg px-2.5 py-2">
                            <p className="truncate text-[9.5px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                                Received
                            </p>
                            <p
                                className="mt-0.5 truncate font-mono text-xs leading-tight font-bold whitespace-nowrap tabular-nums text-[var(--positive)] sm:text-[13px]"
                                title={fmt(totalInc, 'transactions')}
                            >
                                {fmt(totalInc, 'transactions')}
                            </p>
                        </div>
                        <div className="journal-card flex min-w-0 flex-col justify-center rounded-lg px-2.5 py-2">
                            <p className="truncate text-[9.5px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                                Spent
                            </p>
                            <p
                                className="mt-0.5 truncate font-mono text-xs leading-tight font-bold whitespace-nowrap tabular-nums text-[var(--negative)] sm:text-[13px]"
                                title={fmt(totalExp, 'transactions')}
                            >
                                {fmt(totalExp, 'transactions')}
                            </p>
                        </div>
                    </div>

                    <div className={isTablet ? 'grid grid-cols-2 items-stretch gap-2.5' : 'space-y-2'}>
                        <section
                            data-test="dash-accounts"
                            className="journal-card flex min-w-0 flex-col rounded-lg p-2.5"
                        >
                            <h3 className="mb-1.5 font-serif text-[13px] font-bold">Accounts</h3>
                            {waitFor('accounts') ? (
                                waitFor('accounts')
                            ) : data.accounts.length > 0 ? (
                                <div className="max-h-[112px] space-y-1.5 overflow-y-auto pr-0.5">
                                    {data.accounts.map((acc) => (
                                        <div
                                            key={acc.id}
                                            className="flex items-center justify-between gap-2 rounded-md border border-[var(--paper-border)] px-2.5 py-1.5"
                                        >
                                            <div className="flex min-w-0 items-center gap-2">
                                                <span className="shrink-0 text-xs" aria-hidden>
                                                    {iconForAccount(acc, meta)}
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="truncate text-xs leading-tight font-semibold">
                                                        {acc.name}
                                                    </p>
                                                    <p className="truncate text-[10px] text-[var(--ink-muted)]">
                                                        {displayLabel(acc.type)}
                                                    </p>
                                                </div>
                                            </div>
                                            <span className="shrink-0 truncate font-mono text-xs font-bold whitespace-nowrap">
                                                {fmt(acc.balance)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-[11px] text-[var(--ink-muted)]">No accounts yet.</p>
                            )}
                        </section>

                        <section className="journal-card flex min-w-0 flex-col rounded-lg p-2.5">
                            <div className="mb-1.5 flex items-center justify-between">
                                <h3 className="font-serif text-[13px] font-bold">Monthly Trend</h3>
                                <span className="font-mono text-[10px] text-[var(--ink-muted)]">Last 3 mo</span>
                            </div>
                            {waitFor('transactions') ? (
                                waitFor('transactions')
                            ) : trend.length > 0 ? (
                                <div className="space-y-1.5">
                                    {trend.map((m) => (
                                        <div key={m.ym} className="flex min-w-0 items-center gap-2 text-[11px]">
                                            <span className="w-11 shrink-0 font-mono text-[10px] font-semibold text-[var(--ink-muted)]">
                                                {m.label}
                                            </span>
                                            <div className="h-2 min-w-6 flex-1 overflow-hidden rounded-full bg-[var(--paper-left)]">
                                                <div
                                                    className="h-full rounded-full"
                                                    style={{
                                                        width: `${Math.max(8, Math.round((m.amt / maxTrend) * 100))}%`,
                                                        background:
                                                            m.ym === currentYm ? 'var(--accent)' : 'var(--ink-muted)',
                                                        opacity: m.ym === currentYm ? 1 : 0.45,
                                                    }}
                                                />
                                            </div>
                                            <span className="shrink-0 text-right font-mono text-[11px] font-semibold whitespace-nowrap tabular-nums">
                                                {fmt(m.amt)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-[11px] text-[var(--ink-muted)]">No monthly expenses yet.</p>
                            )}
                        </section>
                    </div>
                </div>
            ),
            right: (
                <div>
                    <div className={isTablet ? 'mb-2.5 grid grid-cols-2 items-stretch gap-2.5' : 'mb-2.5 space-y-2.5'}>
                        <section
                            data-test="dash-categories"
                            className="journal-card flex min-w-0 flex-col rounded-lg p-3"
                        >
                            <div className="mb-2 flex items-center justify-between gap-2">
                                <h3 className="font-serif text-[13px] font-bold">Spending by Category</h3>
                                <span
                                    className="truncate rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold"
                                    style={{ background: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
                                >
                                    {rangeLabel}
                                </span>
                            </div>
                            {waitFor('transactions') ? (
                                waitFor('transactions')
                            ) : cats.length > 0 ? (
                                <div className="space-y-2">
                                    {cats.slice(0, 5).map(({ cat, amt, pct }) => (
                                        <div key={cat} className="min-w-0">
                                            <div className="mb-0.5 flex items-center justify-between gap-2 text-xs">
                                                <span className="min-w-0 truncate font-semibold">
                                                    {iconForCategory(cat, meta)} {displayLabel(cat)}
                                                </span>
                                                <span className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] font-bold whitespace-nowrap">
                                                    <span className="text-[10px] font-normal text-[var(--ink-muted)]">
                                                        {pct}%
                                                    </span>
                                                    {fmt(amt)}
                                                </span>
                                            </div>
                                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--paper-left)]">
                                                <div
                                                    className="h-full rounded-full"
                                                    style={{ width: `${pct}%`, background: 'var(--accent)' }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="py-1 text-xs text-[var(--ink-muted)]">No expenses in {rangeLabel}.</p>
                            )}
                        </section>

                        <section className="journal-card flex min-w-0 flex-col rounded-lg p-3">
                            <h3 className="mb-1.5 font-serif text-[13px] font-bold">Top Expenses in Range</h3>
                            {waitFor('transactions') ? (
                                waitFor('transactions')
                            ) : topExpenses.length > 0 ? (
                                <div className="space-y-1.5">
                                    {topExpenses.map((t) => (
                                        <div
                                            key={t.id}
                                            className="flex items-center justify-between gap-2 rounded-md border border-[var(--paper-border)] px-2.5 py-1 text-xs"
                                        >
                                            <div className="min-w-0 flex-1 truncate">
                                                <span className="font-semibold">
                                                    {t.note || displayLabel(t.category)}
                                                </span>
                                                <span className="ml-1 font-mono text-[10px] text-[var(--ink-muted)]">
                                                    {t.date}
                                                </span>
                                            </div>
                                            <span className="shrink-0 font-mono text-xs font-bold whitespace-nowrap text-[var(--negative)]">
                                                -{fmt(t.amount)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-[11px] text-[var(--ink-muted)]">No expenses in this period.</p>
                            )}
                        </section>
                    </div>

                    <section className="journal-card min-w-0 rounded-lg p-3">
                        <div className="mb-1 flex items-center justify-between gap-2">
                            <h3 className="font-serif text-[13px] font-bold">Yearly Recurring Summary</h3>
                            <button
                                type="button"
                                data-test="dash-new-bill"
                                className="shrink-0 cursor-pointer rounded-md border border-[var(--paper-border)] bg-[var(--paper-card)] px-2 py-0.5 text-[10.5px] font-semibold"
                                onClick={() => onOpenModal({ type: 'bill' })}
                            >
                                + Recurring
                            </button>
                        </div>
                        {waitFor('recurring', 'yearSummary') ? (
                            waitFor('recurring', 'yearSummary')
                        ) : billsThisYear > 0 ? (
                            <p className="text-xs leading-snug break-words text-[var(--ink-muted)]">
                                Recurring payments come to{' '}
                                <strong className="whitespace-nowrap text-[var(--ink)]">
                                    {fmt(data.yearSummary.recurringPerYear)}
                                </strong>{' '}
                                in {data.yearSummary.year} (
                                <strong className="whitespace-nowrap text-[var(--ink)]">
                                    {fmt(data.yearSummary.recurringPerMonth)}
                                </strong>
                                /mo average across {billsThisYear} {billsThisYear === 1 ? 'bill' : 'bills'}).
                            </p>
                        ) : (
                            <p className="text-xs leading-snug text-[var(--ink-muted)]">
                                No recurring bills configured for {profileName}.
                            </p>
                        )}
                    </section>
                </div>
            ),
        };
    }

    // -------------------------------------------------------------------------
    // CHAPTER 03: SCHEDULE (Routines & Highlights | 30-Day Rolling Agenda)
    // -------------------------------------------------------------------------
    if (tabIndex === 2) {
        const pageSize = mode === 'pc' ? 8 : mode === 'tablet' ? 5 : 4;
        const pages = Math.max(1, Math.ceil(data.agenda.length / pageSize));
        const safePage = Math.min(subPages.schedule, pages - 1);
        const pageItems = data.agenda.slice(safePage * pageSize, (safePage + 1) * pageSize);
        const recurringSeries = data.events.filter((ev) => ev.repeat !== 'none');
        const evById = new Map(data.events.map((e) => [e.id, e]));
        const isTablet = mode === 'tablet';

        return {
            left: (
                <div className="flex min-h-0 flex-1 flex-col">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                        <h3 className="font-serif text-base font-bold">Routines &amp; Highlights</h3>
                        <button
                            type="button"
                            data-test="schedule-new-event"
                            className="cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold text-white shadow-xs"
                            style={{ background: 'var(--accent-btn)' }}
                            onClick={() => onOpenModal({ type: 'ev' })}
                        >
                            + New Event
                        </button>
                    </div>
                    <section
                        data-test="recurring-series-card"
                        className="journal-card flex min-h-0 flex-col rounded-xl p-3"
                    >
                        <p className="mb-2 text-[10px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                            Active Recurring Series
                        </p>
                        <div
                            className={`lg:min-h-0 lg:overflow-y-auto ${isTablet ? 'grid grid-cols-2 gap-2' : 'space-y-1.5'}`}
                        >
                            {waitFor('events') ? (
                                waitFor('events')
                            ) : recurringSeries.length > 0 ? (
                                recurringSeries.map((ev) => (
                                    <div
                                        key={ev.id}
                                        data-test="series-row"
                                        className="flex items-center justify-between gap-2 rounded-lg border border-[var(--paper-border)] px-2.5 py-1.5"
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate text-[13px] font-semibold">{ev.title}</p>
                                            <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                                                {formatDisplayTime(ev.time)} · {displayLabel(ev.repeat)}
                                                {ev.end && ` · until ${ev.end}`}
                                            </p>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-1">
                                            <button
                                                type="button"
                                                data-test={`edit-series-${ev.id}`}
                                                aria-label={`Edit ${ev.title}`}
                                                title="Edit"
                                                className="icon-action"
                                                onClick={() => onOpenModal({ type: 'ev', editing: ev })}
                                            >
                                                <EditIcon />
                                            </button>
                                            <button
                                                type="button"
                                                data-test={`del-series-${ev.id}`}
                                                aria-label={`Delete ${ev.title}`}
                                                title="Delete"
                                                className="icon-action icon-action-danger"
                                                onClick={() => onDeleteEvent(ev.id)}
                                            >
                                                <TrashIcon />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <p className="py-2 text-xs text-[var(--ink-muted)]">No recurring events yet.</p>
                            )}
                        </div>
                    </section>
                </div>
            ),
            right: (
                <section data-test="agenda-card" className="journal-card flex flex-1 flex-col rounded-xl p-3.5">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                        <h3 className="font-serif text-base font-bold">
                            {agendaFrom ? `30 Days from ${formatDisplayDate(agendaFrom)}` : 'Upcoming 30 Days'}
                        </h3>
                        {pages > 1 ? (
                            <InlinePager
                                pageKey="schedule"
                                safePage={safePage}
                                pages={pages}
                                label="schedule page"
                                onSubPageTurn={onSubPageTurn}
                            />
                        ) : (
                            <span
                                className="rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold"
                                style={{ background: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
                            >
                                {isReady('agenda') ? data.agenda.length : '…'} events
                            </span>
                        )}
                    </div>
                    <div className="mb-2.5 max-w-52">
                        <BookDateField
                            key={agendaFrom}
                            fieldKey="agendaFrom"
                            label="First day"
                            value={agendaFrom || data.today}
                            align="left"
                            openKey={openDate}
                            onToggle={(key) => setOpenDate((open) => (open === key ? null : key))}
                            onPick={(iso) => {
                                setOpenDate(null);
                                onChangeAgendaFrom(iso);
                            }}
                        />
                    </div>
                    <div className="space-y-1.5">
                        {waitFor('agenda') ? (
                            waitFor('agenda')
                        ) : pageItems.length > 0 ? (
                            pageItems.map((entry) => {
                                const rawEv = evById.get(entry.id) ?? entry;
                                return (
                                    <div
                                        key={`${entry.id}-${entry.on}`}
                                        data-test="agenda-row"
                                        className="flex items-center justify-between gap-2 rounded-lg border border-[var(--paper-border)] px-2.5 py-1.5 text-[13px]"
                                    >
                                        <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-2">
                                            <div className="flex shrink-0 items-center gap-1.5">
                                                <span className="font-mono text-[10.5px] font-semibold whitespace-nowrap text-[var(--ink-muted)] sm:text-[11px]">
                                                    {entry.on}
                                                </span>
                                                <span
                                                    className="rounded px-1.5 py-0.5 font-mono text-[10.5px] font-bold whitespace-nowrap sm:text-[11px]"
                                                    style={{
                                                        background: 'var(--accent-soft)',
                                                        color: 'var(--accent-ink)',
                                                    }}
                                                >
                                                    {formatDisplayTime(entry.time)}
                                                </span>
                                            </div>
                                            <span className="min-w-0 truncate text-xs font-semibold sm:text-[13px] sm:font-medium">
                                                {entry.title}
                                            </span>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-1">
                                            <button
                                                type="button"
                                                data-test={`edit-agenda-${entry.id}`}
                                                aria-label={`Edit ${entry.title}`}
                                                title="Edit"
                                                className="icon-action"
                                                onClick={() => onOpenModal({ type: 'ev', editing: rawEv })}
                                            >
                                                <EditIcon />
                                            </button>
                                            <button
                                                type="button"
                                                data-test={`del-agenda-${entry.id}`}
                                                aria-label={`Delete ${entry.title}`}
                                                title="Delete"
                                                className="icon-action icon-action-danger"
                                                onClick={() => onDeleteEvent(entry.id)}
                                            >
                                                <TrashIcon />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })
                        ) : (
                            <p className="py-4 text-center text-xs text-[var(--ink-muted)]">
                                No upcoming events — click + New Event.
                            </p>
                        )}
                    </div>
                </section>
            ),
        };
    }

    // -------------------------------------------------------------------------
    // CHAPTER 04: NOTES (Pinned Notes | All Notes)
    // -------------------------------------------------------------------------
    if (tabIndex === 3) {
        const orderIndex = new Map(meta.noteOrder.map((id, i) => [id, i]));
        const orderedNotes = [...data.notes].sort(
            (a, b) => (orderIndex.get(a.id) ?? 9999) - (orderIndex.get(b.id) ?? 9999),
        );
        const q = noteSearch.trim().toLowerCase();
        const matchingNotes = q
            ? orderedNotes.filter((n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q))
            : orderedNotes;
        const pinnedNotes = matchingNotes.filter((n) => n.pinned);
        const otherNotes = matchingNotes.filter((n) => !n.pinned);

        const pinnedPerPage = mode === 'pc' ? 4 : mode === 'tablet' ? 2 : 1;
        const otherPerPage = mode === 'pc' ? 4 : mode === 'tablet' ? 4 : 2;
        const pPages = Math.max(1, Math.ceil(pinnedNotes.length / pinnedPerPage));
        const oPages = Math.max(1, Math.ceil(otherNotes.length / otherPerPage));
        const safeP = Math.min(subPages.pinnedNotes, pPages - 1);
        const safeO = Math.min(subPages.notes, oPages - 1);
        const visiblePinned = pinnedNotes.slice(safeP * pinnedPerPage, (safeP + 1) * pinnedPerPage);
        const visibleOther = otherNotes.slice(safeO * otherPerPage, (safeO + 1) * otherPerPage);

        // A note without a chosen color gets one from its id, so it keeps it when it is pinned, moved or searched for.
        const colorFor = (note: Note) =>
            meta.noteColors[note.id] ??
            [...note.id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % STICKY_COLORS.length;

        // A note goes in front of the one before it, or the one after it goes in front of this note.
        const moveNote = (note: Note, step: -1 | 1) => {
            const zone = note.pinned ? pinnedNotes : otherNotes;
            const neighbour = zone[zone.indexOf(note) + step] as Note | undefined;
            if (!neighbour) return;
            const [first, second] = step < 0 ? [note, neighbour] : [neighbour, note];
            onReorderNote(first.id, second.id, note.pinned);
        };

        return {
            left: (
                <div
                    data-test="pinned-notes-zone"
                    className="flex flex-1 flex-col"
                    onDragOver={(ev) => ev.preventDefault()}
                    onDrop={() => {
                        if (draggedNoteId) onReorderNote(draggedNoteId, null, true);
                    }}
                >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-serif text-base font-bold">Pinned Notes ({pinnedNotes.length})</h3>
                        <div className="flex items-center gap-1.5">
                            <InlinePager
                                pageKey="pinnedNotes"
                                safePage={safeP}
                                pages={pPages}
                                label="pinned notes page"
                                onSubPageTurn={onSubPageTurn}
                            />
                            <button
                                type="button"
                                data-test="open-note-modal"
                                className="cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold text-white shadow-xs"
                                style={{ background: 'var(--accent-btn)' }}
                                onClick={() =>
                                    onOpenModal({ type: 'note', colorIdx: data.notes.length % STICKY_COLORS.length })
                                }
                            >
                                + Stick Note
                            </button>
                        </div>
                    </div>
                    {waitFor('notes') ? (
                        waitFor('notes')
                    ) : visiblePinned.length > 0 ? (
                        <div className="grid auto-rows-fr gap-2.5 px-0.5 pt-1 sm:grid-cols-2">
                            {visiblePinned.map((n) => (
                                <StickyNoteCard
                                    key={n.id}
                                    note={n}
                                    colorIdx={colorFor(n)}
                                    onTogglePin={onToggleNotePin}
                                    onEdit={(item, cIdx) =>
                                        onOpenModal({ type: 'note', editing: item, colorIdx: cIdx })
                                    }
                                    onDelete={onDeleteNote}
                                    onDragStart={setDraggedNoteId}
                                    onMove={moveNote}
                                    onDropOnNote={(targetId, targetPinned) => {
                                        if (draggedNoteId) onReorderNote(draggedNoteId, targetId, targetPinned);
                                    }}
                                />
                            ))}
                        </div>
                    ) : (
                        <p className="rounded-xl border border-dashed border-[var(--paper-border)] p-5 text-center text-xs text-[var(--ink-muted)]">
                            Click the pin icon on any sticker to keep it here.
                        </p>
                    )}
                </div>
            ),
            right: (
                <div
                    data-test="all-notes-zone"
                    className="flex flex-1 flex-col"
                    onDragOver={(ev) => ev.preventDefault()}
                    onDrop={() => {
                        if (draggedNoteId) onReorderNote(draggedNoteId, null, false);
                    }}
                >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-serif text-base font-bold">All Notes ({otherNotes.length})</h3>
                        <div className="flex items-center gap-1.5">
                            <input
                                type="search"
                                data-test="note-search"
                                aria-label="Search notes"
                                placeholder="Search notes…"
                                value={noteSearch}
                                onChange={(e) => onChangeNoteSearch(e.target.value)}
                                className="w-28 rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2 py-0.5 text-xs text-[var(--ink)] sm:w-36"
                            />
                            <InlinePager
                                pageKey="notes"
                                safePage={safeO}
                                pages={oPages}
                                label="notes page"
                                onSubPageTurn={onSubPageTurn}
                            />
                        </div>
                    </div>
                    {waitFor('notes') ? (
                        waitFor('notes')
                    ) : visibleOther.length > 0 ? (
                        <div className="grid auto-rows-fr gap-2.5 px-0.5 pt-1 sm:grid-cols-2">
                            {visibleOther.map((n) => (
                                <StickyNoteCard
                                    key={n.id}
                                    note={n}
                                    colorIdx={colorFor(n)}
                                    onTogglePin={onToggleNotePin}
                                    onEdit={(item, cIdx) =>
                                        onOpenModal({ type: 'note', editing: item, colorIdx: cIdx })
                                    }
                                    onDelete={onDeleteNote}
                                    onDragStart={setDraggedNoteId}
                                    onMove={moveNote}
                                    onDropOnNote={(targetId, targetPinned) => {
                                        if (draggedNoteId) onReorderNote(draggedNoteId, targetId, targetPinned);
                                    }}
                                />
                            ))}
                        </div>
                    ) : (
                        <p className="rounded-xl border border-dashed border-[var(--paper-border)] p-5 text-center text-xs text-[var(--ink-muted)]">
                            {q
                                ? 'No matching notes found.'
                                : 'All your notes are pinned — click + Stick Note to add more.'}
                        </p>
                    )}
                </div>
            ),
        };
    }

    // -------------------------------------------------------------------------
    // CHAPTER 05: MONEY (Accounts & Month | Transaction Ledger)
    // -------------------------------------------------------------------------
    const moneyPager = (
        <InlinePager
            pageKey="moneyPage"
            safePage={subPages.moneyPage}
            pages={MONEY_PAGES.length}
            label="page of Money"
            onSubPageTurn={onSubPageTurn}
        />
    );
    const newRecurring = (
        <button
            type="button"
            data-test="money-new-bill"
            className="cursor-pointer rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1 text-xs font-semibold"
            onClick={() => onOpenModal({ type: 'bill' })}
        >
            + Recurring
        </button>
    );

    if (subPages.moneyPage > 0) {
        const { label } = MONEY_PAGES[subPages.moneyPage];
        const pages = {
            Month: () =>
                monthPages({
                    data,
                    month: overviewMonth,
                    waiting: waitFor('settings', 'transactions', 'recurring'),
                    onPick: setOverviewMonth,
                    onPay: onMarkBillPaid,
                }),
            Recurring: () =>
                recurringPages({
                    data,
                    meta,
                    waiting: waitFor('settings', 'transactions', 'recurring'),
                    onEdit: (rule) => onOpenModal({ type: 'bill', editing: rule }),
                    onSave,
                }),
            Accounts: () =>
                accountPages({
                    data,
                    meta,
                    editing: editingAccount,
                    waiting: waitFor('settings', 'accounts'),
                    onEdit: setEditingAccount,
                    onSave,
                }),
        }[label]!();

        return {
            left: (
                <>
                    <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2">
                        <h2 className="truncate font-serif text-base font-bold tracking-tight">{label}</h2>
                        <div className="flex shrink-0 items-center gap-1.5">
                            {label === 'Recurring' && newRecurring}
                            {moneyPager}
                        </div>
                    </div>
                    {pages.left}
                </>
            ),
            right: pages.right,
        };
    }

    const byMonth =
        moneyMonth === 'all' ? data.transactions : data.transactions.filter((t) => t.date.startsWith(moneyMonth));
    const monthInc = byMonth.filter((t) => t.kind === 'income').reduce((s, t) => s + t.amount, 0);
    const monthExp = byMonth.filter((t) => t.kind === 'expense').reduce((s, t) => s + t.amount, 0);
    const monthNet = monthInc - monthExp;

    const byType = moneyKind === 'all' ? byMonth : byMonth.filter((t) => t.kind === moneyKind);
    const dynamicCats = [...new Set(data.transactions.map((t) => t.category))];
    const baseCats =
        moneyKind === 'all'
            ? [...TYPE_CATEGORIES.expense, ...TYPE_CATEGORIES.income]
            : TYPE_CATEGORIES[moneyKind as Transaction['kind']];
    const catChoices = [...new Set([...baseCats, ...dynamicCats])];
    const validCat = catChoices.includes(moneyCategory) ? moneyCategory : 'all';
    const filtered = (validCat === 'all' ? byType : byType.filter((t) => t.category === validCat))
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date));

    const typeOpts: DropdownOption[] = [
        { value: 'all', label: 'All Types', icon: '📑' },
        { value: 'expense', label: 'Expense', icon: '💸' },
        { value: 'income', label: 'Income', icon: '💰' },
        { value: 'transfer', label: 'Transfer', icon: '⇄' },
    ];
    const catOpts: DropdownOption[] = [
        {
            value: 'all',
            label: moneyKind === 'all' ? 'All Categories' : `All ${displayLabel(moneyKind)} Categories`,
            icon: '✨',
        },
        ...catChoices.map((c) => ({ value: c, label: displayLabel(c), icon: iconForCategory(c, meta) })),
    ];

    const txPerPage = mode === 'pc' ? 7 : mode === 'tablet' ? 4 : 3;
    const txPages = Math.max(1, Math.ceil(filtered.length / txPerPage));
    const safeTxPage = Math.min(subPages.money, txPages - 1);
    const visibleTx = filtered.slice(safeTxPage * txPerPage, (safeTxPage + 1) * txPerPage);
    const isTabletMoney = mode === 'tablet';

    return {
        left: (
            <div
                onClick={() => {
                    if (openMoneyDd) setOpenMoneyDd(null);
                }}
            >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-2">
                        <h3 className="font-serif text-base font-bold">Accounts &amp; Month</h3>
                        {moneyPager}
                    </div>
                    <div className="flex items-center gap-1.5">
                        {newRecurring}
                        <button
                            type="button"
                            data-test="money-new-tx"
                            className="cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold text-white shadow-xs"
                            style={{ background: 'var(--accent-btn)' }}
                            onClick={() => onOpenModal({ type: 'tx' })}
                        >
                            + Transaction
                        </button>
                    </div>
                </div>

                <div className="journal-card mb-2 flex flex-wrap items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5">
                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            data-test="money-month-prev"
                            aria-label="Previous month"
                            className="cursor-pointer rounded-md border border-[var(--paper-border)] bg-[var(--paper-left)] px-2 py-0.5 text-xs font-bold"
                            onClick={() => onChangeMoneyMonth(shiftMonthKey(moneyMonth, data.today, -1))}
                        >
                            ‹
                        </button>
                        <span
                            data-test="money-month-label"
                            className="min-w-[96px] text-center font-serif text-[11.5px] font-bold sm:min-w-[112px] sm:text-xs"
                        >
                            {formatMonthLabel(moneyMonth)}
                        </span>
                        <button
                            type="button"
                            data-test="money-month-next"
                            aria-label="Next month"
                            className="cursor-pointer rounded-md border border-[var(--paper-border)] bg-[var(--paper-left)] px-2 py-0.5 text-xs font-bold"
                            onClick={() => onChangeMoneyMonth(shiftMonthKey(moneyMonth, data.today, 1))}
                        >
                            ›
                        </button>
                    </div>
                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            data-test="money-month-current"
                            aria-pressed={moneyMonth === currentYm}
                            className={`cursor-pointer rounded-md border px-2 py-0.5 text-[10px] font-semibold ${moneyMonth === currentYm ? 'text-white' : ''}`}
                            style={
                                moneyMonth === currentYm
                                    ? { background: 'var(--accent-btn)', borderColor: 'var(--accent-btn)' }
                                    : {
                                          borderColor: 'var(--paper-border)',
                                          background: 'var(--paper-card)',
                                          color: 'var(--ink-muted)',
                                      }
                            }
                            onClick={() => onChangeMoneyMonth(currentYm)}
                        >
                            Current
                        </button>
                        <button
                            type="button"
                            data-test="money-month-all"
                            aria-pressed={moneyMonth === 'all'}
                            className={`cursor-pointer rounded-md border px-2 py-0.5 text-[10px] font-semibold ${moneyMonth === 'all' ? 'text-white' : ''}`}
                            style={
                                moneyMonth === 'all'
                                    ? { background: 'var(--accent-btn)', borderColor: 'var(--accent-btn)' }
                                    : {
                                          borderColor: 'var(--paper-border)',
                                          background: 'var(--paper-card)',
                                          color: 'var(--ink-muted)',
                                      }
                            }
                            onClick={() => onChangeMoneyMonth('all')}
                        >
                            All
                        </button>
                    </div>
                </div>

                <div className="space-y-2">
                    <div className={isTabletMoney ? 'grid grid-cols-2 items-stretch gap-2' : 'space-y-2'}>
                        <section className="journal-card relative z-20 flex flex-col justify-center rounded-xl p-2.5">
                            <div className="mb-1.5 flex items-center justify-between">
                                <p className="text-[10px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                                    Filter Ledger
                                </p>
                                {(moneyKind !== 'all' || validCat !== 'all') && (
                                    <button
                                        type="button"
                                        data-test="money-filter-reset"
                                        className="cursor-pointer text-[11px] font-semibold text-[var(--accent-ink)]"
                                        onClick={() => {
                                            onChangeMoneyKind('all');
                                            onChangeMoneyCategory('all');
                                        }}
                                    >
                                        Reset
                                    </button>
                                )}
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <MoneyFilterDropdown
                                    which="type"
                                    label="Type"
                                    options={typeOpts}
                                    value={moneyKind}
                                    openWhich={openMoneyDd}
                                    onToggle={(w) => setOpenMoneyDd((cur) => (cur === w ? null : w))}
                                    onPick={(val) => {
                                        onChangeMoneyKind(val);
                                        setOpenMoneyDd(null);
                                    }}
                                />
                                <MoneyFilterDropdown
                                    which="category"
                                    label="Category"
                                    options={catOpts}
                                    value={validCat}
                                    openWhich={openMoneyDd}
                                    onToggle={(w) => setOpenMoneyDd((cur) => (cur === w ? null : w))}
                                    onPick={(val) => {
                                        onChangeMoneyCategory(val);
                                        setOpenMoneyDd(null);
                                    }}
                                />
                            </div>
                        </section>

                        <div
                            data-test="money-accounts-grid"
                            className="grid max-h-[108px] auto-rows-fr grid-cols-2 gap-2 overflow-y-auto pr-0.5"
                        >
                            {waitFor('accounts')}
                            {data.accounts.map((acc) => (
                                <div
                                    key={acc.id}
                                    data-test="money-account-tile"
                                    className="journal-card flex min-w-0 flex-col justify-center rounded-xl px-2.5 py-1.5"
                                >
                                    <p className="truncate text-[9.5px] font-semibold uppercase text-[var(--ink-muted)]">
                                        {iconForAccount(acc, meta)} {acc.name}
                                    </p>
                                    <p
                                        className="mt-0.5 truncate font-mono text-xs font-bold whitespace-nowrap tabular-nums sm:text-[13px]"
                                        title={fmt(acc.balance)}
                                    >
                                        {fmt(acc.balance)}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="journal-card flex flex-col divide-y divide-[var(--paper-border)] rounded-xl sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:py-2 sm:text-center">
                        <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-1.5 sm:block sm:px-2 sm:py-0">
                            <p className="text-[9.5px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">
                                Received
                            </p>
                            <p
                                className="truncate font-mono text-xs font-bold whitespace-nowrap tabular-nums text-[var(--positive)] sm:mt-0.5"
                                title={`+${fmt(monthInc, 'transactions')}`}
                            >
                                +{fmt(monthInc, 'transactions')}
                            </p>
                        </div>
                        <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-1.5 sm:block sm:px-2 sm:py-0">
                            <p className="text-[9.5px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">
                                Spent
                            </p>
                            <p
                                className="truncate font-mono text-xs font-bold whitespace-nowrap tabular-nums text-[var(--negative)] sm:mt-0.5"
                                title={`-${fmt(monthExp, 'transactions')}`}
                            >
                                -{fmt(monthExp, 'transactions')}
                            </p>
                        </div>
                        <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-1.5 sm:block sm:px-2 sm:py-0">
                            <p className="text-[9.5px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">
                                Net
                            </p>
                            <p
                                className="truncate font-mono text-xs font-bold whitespace-nowrap tabular-nums sm:mt-0.5"
                                title={`${monthNet >= 0 ? '+' : '-'}${fmt(Math.abs(monthNet), 'transactions')}`}
                            >
                                {monthNet >= 0 ? '+' : '-'}
                                {fmt(Math.abs(monthNet), 'transactions')}
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        ),
        right: (
            <section data-test="ledger-card" className="journal-card flex flex-1 flex-col rounded-xl p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="font-serif text-base font-bold">{formatMonthLabel(moneyMonth)} Ledger</h3>
                    {txPages > 1 ? (
                        <InlinePager
                            pageKey="money"
                            safePage={safeTxPage}
                            pages={txPages}
                            label="ledger page"
                            onSubPageTurn={onSubPageTurn}
                        />
                    ) : (
                        <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                            {isReady('transactions') ? filtered.length : '…'} entries
                        </span>
                    )}
                </div>
                <div className="space-y-1.5">
                    {waitFor('transactions') ? (
                        waitFor('transactions')
                    ) : visibleTx.length > 0 ? (
                        visibleTx.map((t) => {
                            const sign = t.kind === 'income' ? '+' : t.kind === 'expense' ? '-' : '';
                            const color =
                                t.kind === 'income'
                                    ? 'var(--positive)'
                                    : t.kind === 'expense'
                                      ? 'var(--negative)'
                                      : 'var(--ink)';
                            const fromName = accById.get(t.accountId)?.name ?? 'Account';
                            const toName = t.toAccountId ? (accById.get(t.toAccountId)?.name ?? 'Account') : '';
                            const detail =
                                t.kind === 'transfer'
                                    ? `${t.date} · ${fromName} → ${toName}`
                                    : `${t.date} · ${fromName}`;
                            return (
                                <div
                                    key={t.id}
                                    data-test="ledger-row"
                                    className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg border border-[var(--paper-border)] px-2.5 py-1.5"
                                >
                                    <div className="min-w-0 flex-1 overflow-hidden">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <p className="max-w-full truncate text-[12.5px] font-semibold">
                                                {t.note || displayLabel(t.category)}
                                            </p>
                                            <span
                                                className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                                                style={{
                                                    background: 'var(--accent-soft)',
                                                    color: 'var(--accent-ink)',
                                                }}
                                            >
                                                {iconForCategory(t.category, meta)} {displayLabel(t.category)}
                                            </span>
                                        </div>
                                        <p className="truncate text-[10.5px] text-[var(--ink-muted)]">{detail}</p>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1.5">
                                        <span
                                            className="mr-0.5 font-mono text-[12.5px] font-bold whitespace-nowrap tabular-nums"
                                            style={{ color }}
                                        >
                                            {sign}
                                            {fmt(t.amount)}
                                        </span>
                                        <button
                                            type="button"
                                            data-test={`edit-tx-${t.id}`}
                                            aria-label={`Edit ${t.note || displayLabel(t.category)}`}
                                            title="Edit"
                                            className="icon-action"
                                            onClick={() => onOpenModal({ type: 'tx', editing: t })}
                                        >
                                            <EditIcon />
                                        </button>
                                        <button
                                            type="button"
                                            data-test={`del-tx-${t.id}`}
                                            aria-label={`Delete ${t.note || displayLabel(t.category)}`}
                                            title="Delete"
                                            className="icon-action icon-action-danger"
                                            onClick={() => onDeleteTransaction(t.id)}
                                        >
                                            <TrashIcon />
                                        </button>
                                    </div>
                                </div>
                            );
                        })
                    ) : (
                        <p className="py-6 text-center text-xs text-[var(--ink-muted)]">
                            No entries for {formatMonthLabel(moneyMonth)}.
                        </p>
                    )}
                </div>
            </section>
        ),
    };
}
