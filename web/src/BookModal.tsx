import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { localDate } from '../../shared/dates';
import { parseAmount } from '../../shared/money';
import type { Account, Event, Note, Recurring, Todo, Transaction } from '../../shared/schemas';
import { api, ApiError } from './api';
import { ConfirmDialog } from './ConfirmDialog';
import { moveInList } from './focus';
import { changedFields } from './forms';
import {
    ACCOUNT_ICON_CHOICES,
    BASE_ACCOUNT_ICONS,
    BASE_CATEGORY_ICONS,
    CATEGORY_ICON_CHOICES,
    PROFILE_ICONS,
    type WorkspaceMeta,
} from './profiles';

export type ModalRequest =
    | { type: 'tx'; editing?: Transaction }
    | { type: 'bill'; editing?: Recurring }
    | { type: 'task'; editing?: Todo }
    | { type: 'ev'; editing?: Event }
    | { type: 'note'; editing?: Note; colorIdx: number }
    | { type: 'profile' };

export type DropdownOption = {
    value: string;
    label: string;
    icon: string;
    isAction?: boolean;
};

export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
];

export const STICKY_COLORS = [
    {
        name: 'Sunshine',
        bg: 'var(--sticky-0-bg)',
        border: 'var(--sticky-0-bd)',
        ink: 'var(--sticky-0-ink)',
        tilt: '-0.8deg',
    },
    {
        name: 'Mint',
        bg: 'var(--sticky-1-bg)',
        border: 'var(--sticky-1-bd)',
        ink: 'var(--sticky-1-ink)',
        tilt: '0.7deg',
    },
    {
        name: 'Sky',
        bg: 'var(--sticky-2-bg)',
        border: 'var(--sticky-2-bd)',
        ink: 'var(--sticky-2-ink)',
        tilt: '-0.5deg',
    },
    {
        name: 'Lavender',
        bg: 'var(--sticky-3-bg)',
        border: 'var(--sticky-3-bd)',
        ink: 'var(--sticky-3-ink)',
        tilt: '0.9deg',
    },
];

export const TYPE_CATEGORIES: Record<Transaction['kind'], string[]> = {
    expense: ['food', 'groceries', 'rent', 'utilities', 'transport', 'shopping', 'health', 'entertainment', 'other'],
    income: ['salary', 'other'],
    transfer: ['other'],
};

/**
 * Formats an ISO YYYY-MM-DD date string into "DD Mon YYYY".
 * @param iso - ISO date string.
 * @returns Human-readable short date.
 */
export function formatDisplayDate(iso?: string): string {
    if (!iso) return 'Optional date';
    const [y, m, d] = iso.split('-').map(Number);
    return `${String(d).padStart(2, '0')} ${MONTHS_SHORT[(m - 1) % 12]} ${y}`;
}

/**
 * Formats an HH:MM 24-hour time string into 12-hour "HH:MM AM/PM".
 * @param hhmm - 24-hour time string.
 * @returns Human-readable 12-hour time or "All Day".
 */
export function formatDisplayTime(hhmm?: string): string {
    if (!hhmm) return 'All Day';
    const [hRaw, min] = hhmm.split(':').map(Number);
    const period = hRaw >= 12 ? 'PM' : 'AM';
    const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
    return `${String(h12).padStart(2, '0')}:${String(min).padStart(2, '0')} ${period}`;
}

/**
 * Capitalizes a category or enum slug for display.
 * @param text - Raw category or key.
 * @returns Capitalized label.
 */
export function displayLabel(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Resolves the emoji icon for a built-in or custom category.
 * @param cat - Category name.
 * @param meta - Workspace visual metadata.
 * @returns Matching emoji icon.
 */
export function iconForCategory(cat: string, meta: WorkspaceMeta): string {
    const key = cat.toLowerCase();
    return meta.categoryIcons[key] ?? BASE_CATEGORY_ICONS[key] ?? '🏷️';
}

/**
 * Resolves the emoji icon for an account.
 * @param account - Account record.
 * @param meta - Workspace visual metadata.
 * @returns Matching emoji icon.
 */
export function iconForAccount(account: Account, meta: WorkspaceMeta): string {
    return meta.accountIcons[account.id] ?? BASE_ACCOUNT_ICONS[account.type];
}

/**
 * Custom book-themed dropdown select widget matching the redesign preview.
 * @param props - Field key, label, options, current value, open dropdown state, and selection callback.
 * @returns Book-themed dropdown field.
 */
function BookSelectField({
    fieldKey,
    label,
    options,
    value,
    openKey,
    onToggle,
    onPick,
}: {
    fieldKey: string;
    label: string;
    options: DropdownOption[];
    value: string;
    openKey: string | null;
    onToggle: (key: string) => void;
    onPick: (val: string) => void;
}) {
    const isOpen = openKey === fieldKey;
    const activeOpt = options.find((opt) => opt.value === value) ?? { icon: '', label: 'Choose one' }; // it may be deleted by now

    return (
        <div className="block text-[11px] font-semibold tracking-wide uppercase" style={{ color: 'var(--ink-muted)' }}>
            <span id={`label-${fieldKey}`}>{label}</span>
            <div
                className="relative mt-1 normal-case"
                onKeyDown={(ev) => moveInList(ev, isOpen, () => onToggle(fieldKey))}
            >
                <button
                    type="button"
                    data-test={`select-${fieldKey}`}
                    aria-labelledby={`label-${fieldKey} value-${fieldKey}`}
                    aria-expanded={isOpen}
                    className="book-dd-trigger w-full py-1.5 text-xs font-medium sm:text-sm"
                    onClick={(ev) => {
                        ev.stopPropagation();
                        onToggle(fieldKey);
                    }}
                >
                    <span className="flex min-w-0 items-center gap-1.5 truncate">
                        <span className="inline-flex w-5 shrink-0 justify-center" aria-hidden>
                            {activeOpt.icon}
                        </span>
                        <span id={`value-${fieldKey}`} className="truncate">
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
                    >
                        <path d="m6 9 6 6 6-6" />
                    </svg>
                </button>
                {isOpen && (
                    <div
                        data-test={`menu-${fieldKey}`}
                        className="book-dd-menu book-dd-menu-left"
                        onClick={(ev) => ev.stopPropagation()}
                    >
                        {options.map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                data-test={`option-${fieldKey}-${opt.value}`}
                                data-choice
                                aria-current={opt.value === value}
                                className={
                                    opt.isAction
                                        ? 'book-dd-add'
                                        : `book-dd-option ${opt.value === value ? 'selected' : ''}`
                                }
                                onClick={() => onPick(opt.value)}
                            >
                                <span className="flex items-center gap-2 truncate">
                                    <span className="inline-flex w-5 shrink-0 justify-center" aria-hidden>
                                        {opt.icon}
                                    </span>
                                    <span className="truncate">{opt.label}</span>
                                </span>
                                {!opt.isAction && opt.value === value && <span className="text-xs font-bold">✓</span>}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

/**
 * Custom book-themed calendar date-picker popover field.
 * @param props - Field key, label, ISO date value, alignment, optional clear support, open key, and callbacks.
 * @returns Book-themed calendar popover field.
 */
export function BookDateField({
    fieldKey,
    label,
    value,
    align,
    allowClear = false,
    openKey,
    onToggle,
    onPick,
}: {
    fieldKey: string;
    label: string;
    value: string;
    align: 'left' | 'right';
    allowClear?: boolean;
    openKey: string | null;
    onToggle: (key: string) => void;
    onPick: (iso: string) => void;
}) {
    const today = localDate(new Date());
    const initialParts = (value || today).split('-').map(Number);
    const [viewYear, setViewYear] = useState(initialParts[0]);
    const [viewMonth, setViewMonth] = useState(initialParts[1] - 1);
    const isOpen = openKey === fieldKey;

    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    /**
     * Navigates the calendar popover by delta months.
     * @param delta - Month offset (-1 or +1).
     */
    const shiftViewMonth = (delta: number) => {
        const next = viewMonth + delta;
        if (next < 0) {
            setViewMonth(11);
            setViewYear((y) => y - 1);
        } else if (next > 11) {
            setViewMonth(0);
            setViewYear((y) => y + 1);
        } else {
            setViewMonth(next);
        }
    };

    return (
        <div className="block text-[11px] font-semibold tracking-wide uppercase" style={{ color: 'var(--ink-muted)' }}>
            <span id={`label-${fieldKey}`}>{label}</span>
            <div className="relative mt-1 normal-case">
                <button
                    type="button"
                    data-test={`date-${fieldKey}`}
                    aria-labelledby={`label-${fieldKey} value-${fieldKey}`}
                    aria-expanded={isOpen}
                    className="book-dd-trigger w-full py-1.5 text-xs font-medium sm:text-sm"
                    onClick={(ev) => {
                        ev.stopPropagation();
                        onToggle(fieldKey);
                    }}
                >
                    <span className="flex items-center gap-1.5 truncate">
                        <span aria-hidden>📅</span>
                        <span id={`value-${fieldKey}`} className="truncate">
                            {formatDisplayDate(value)}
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
                    >
                        <path d="m6 9 6 6 6-6" />
                    </svg>
                </button>
                {isOpen && (
                    <div
                        data-test={`calendar-${fieldKey}`}
                        className={`book-dd-menu book-dd-popover ${align === 'right' ? 'book-dd-menu-right' : 'book-dd-menu-left'} !max-h-none !w-[260px]`}
                        onClick={(ev) => ev.stopPropagation()}
                    >
                        <div className="mb-2.5 flex items-center justify-between">
                            <button
                                type="button"
                                data-test="cal-prev"
                                aria-label="Previous month"
                                className="cursor-pointer rounded-md border border-[var(--paper-border)] bg-[var(--paper-card)] px-2 py-0.5 text-xs font-bold"
                                onClick={() => shiftViewMonth(-1)}
                            >
                                ‹
                            </button>
                            <span className="font-serif text-xs font-bold text-[var(--ink)]">
                                {MONTHS_LONG[viewMonth]} {viewYear}
                            </span>
                            <button
                                type="button"
                                data-test="cal-next"
                                aria-label="Next month"
                                className="cursor-pointer rounded-md border border-[var(--paper-border)] bg-[var(--paper-card)] px-2 py-0.5 text-xs font-bold"
                                onClick={() => shiftViewMonth(1)}
                            >
                                ›
                            </button>
                        </div>
                        <div
                            className="mb-1.5 grid grid-cols-7 text-center text-[10px] font-bold uppercase"
                            style={{ color: 'var(--ink-muted)' }}
                        >
                            <span>Su</span>
                            <span>Mo</span>
                            <span>Tu</span>
                            <span>We</span>
                            <span>Th</span>
                            <span>Fr</span>
                            <span>Sa</span>
                        </div>
                        <div className="grid grid-cols-7 place-items-center gap-1">
                            {Array.from({ length: firstDay }, (_, idx) => (
                                <span key={`pad-${idx}`} />
                            ))}
                            {Array.from({ length: daysInMonth }, (_, idx) => {
                                const day = idx + 1;
                                const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                                const isSel = iso === value;
                                return (
                                    <button
                                        key={iso}
                                        type="button"
                                        data-test={`cal-day-${iso}`}
                                        className={`h-7 w-7 cursor-pointer rounded-lg text-xs font-semibold ${isSel ? 'text-white' : 'hover:bg-black/5'}`}
                                        style={isSel ? { background: 'var(--accent-btn)' } : { color: 'var(--ink)' }}
                                        onClick={() => onPick(iso)}
                                    >
                                        {day}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="mt-3 flex justify-between border-t border-[var(--paper-border)] pt-2.5">
                            <button
                                type="button"
                                data-test="cal-today"
                                className="cursor-pointer text-[11px] font-bold text-[var(--accent-ink)]"
                                onClick={() => onPick(today)}
                            >
                                Today
                            </button>
                            {allowClear && (
                                <button
                                    type="button"
                                    data-test="cal-clear"
                                    className="cursor-pointer text-[11px] font-semibold text-[var(--ink-muted)]"
                                    onClick={() => onPick('')}
                                >
                                    Clear
                                </button>
                            )}
                            <button
                                type="button"
                                data-test="cal-done"
                                className="cursor-pointer text-[11px] font-semibold text-[var(--ink-muted)]"
                                onClick={() => onToggle(fieldKey)}
                            >
                                Done
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

/**
 * Custom book-themed 12-hour AM/PM Hour + Minute time-picker popover field.
 * @param props - Field key, label, 24-hour HH:MM value, open key, and callbacks.
 * @returns Book-themed time-picker field.
 */
function BookTimeField({
    fieldKey,
    label,
    value,
    openKey,
    onToggle,
    onChange,
}: {
    fieldKey: string;
    label: string;
    value: string;
    openKey: string | null;
    onToggle: (key: string) => void;
    onChange: (hhmm: string) => void;
}) {
    const isOpen = openKey === fieldKey;
    const [hRaw, mRaw] = (value || '09:30').split(':').map(Number);
    const curPeriod = hRaw >= 12 ? 'PM' : 'AM';
    const curH12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
    const minutes = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

    /**
     * Updates hour, minute, or AM/PM period while keeping the other components intact.
     * @param part - Which time component changed.
     * @param nextVal - Chosen value.
     */
    const applyPart = (part: 'hour' | 'minute' | 'period', nextVal: number | string) => {
        const period = part === 'period' ? String(nextVal) : curPeriod;
        const h12 = part === 'hour' ? Number(nextVal) : curH12;
        const min = part === 'minute' ? Number(nextVal) : mRaw;
        const h24 = period === 'PM' ? (h12 === 12 ? 12 : h12 + 12) : h12 === 12 ? 0 : h12;
        onChange(`${String(h24).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
    };

    return (
        <div className="block text-[11px] font-semibold tracking-wide uppercase" style={{ color: 'var(--ink-muted)' }}>
            <span id={`label-${fieldKey}`}>{label}</span>
            <div className="relative mt-1 normal-case">
                <button
                    type="button"
                    data-test={`time-${fieldKey}`}
                    aria-labelledby={`label-${fieldKey} value-${fieldKey}`}
                    aria-expanded={isOpen}
                    className="book-dd-trigger w-full py-1.5 text-xs font-medium sm:text-sm"
                    onClick={(ev) => {
                        ev.stopPropagation();
                        onToggle(fieldKey);
                    }}
                >
                    <span className="flex items-center gap-1.5 truncate">
                        <span aria-hidden>🕒</span>
                        <span id={`value-${fieldKey}`}>{formatDisplayTime(value)}</span>
                    </span>
                    <svg
                        className="dd-chev h-3.5 w-3.5 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <path d="m6 9 6 6 6-6" />
                    </svg>
                </button>
                {isOpen && (
                    <div
                        data-test={`time-popover-${fieldKey}`}
                        className="book-dd-menu book-dd-popover book-dd-menu-right !max-h-none !w-[264px]"
                        onClick={(ev) => ev.stopPropagation()}
                    >
                        <div className="mb-3 flex items-center justify-between gap-2">
                            <span className="font-serif text-xs font-bold text-[var(--ink)]">Pick Time</span>
                            <div className="flex gap-1.5">
                                {(['AM', 'PM'] as const).map((per) => (
                                    <button
                                        key={per}
                                        type="button"
                                        data-test={`time-period-${per}`}
                                        className={`cursor-pointer rounded-md border px-2.5 py-0.5 text-[11px] font-bold ${curPeriod === per ? 'text-white' : ''}`}
                                        style={
                                            curPeriod === per
                                                ? { background: 'var(--accent-btn)', borderColor: 'var(--accent-btn)' }
                                                : {
                                                      borderColor: 'var(--paper-border)',
                                                      background: 'var(--paper-card)',
                                                      color: 'var(--ink)',
                                                  }
                                        }
                                        onClick={() => applyPart('period', per)}
                                    >
                                        {per}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <p className="mb-1.5 text-[10px] font-bold tracking-wider uppercase text-[var(--ink-muted)]">
                            Hour
                        </p>
                        <div className="mb-3 grid grid-cols-6 gap-1.5">
                            {Array.from({ length: 12 }, (_, idx) => idx + 1).map((h) => (
                                <button
                                    key={h}
                                    type="button"
                                    data-test={`time-hour-${h}`}
                                    className={`cursor-pointer rounded-md py-1 text-xs font-semibold ${curH12 === h ? 'text-white' : 'hover:bg-black/5'}`}
                                    style={curH12 === h ? { background: 'var(--accent-btn)' } : { color: 'var(--ink)' }}
                                    onClick={() => applyPart('hour', h)}
                                >
                                    {String(h).padStart(2, '0')}
                                </button>
                            ))}
                        </div>
                        <p className="mb-1.5 text-[10px] font-bold tracking-wider uppercase text-[var(--ink-muted)]">
                            Minute
                        </p>
                        <div className="grid grid-cols-4 gap-1.5">
                            {minutes.map((mm) => (
                                <button
                                    key={mm}
                                    type="button"
                                    data-test={`time-min-${mm}`}
                                    className={`cursor-pointer rounded-md py-1 text-xs font-semibold ${mRaw === mm ? 'text-white' : 'hover:bg-black/5'}`}
                                    style={mRaw === mm ? { background: 'var(--accent-btn)' } : { color: 'var(--ink)' }}
                                    onClick={() => applyPart('minute', mm)}
                                >
                                    :{String(mm).padStart(2, '0')}
                                </button>
                            ))}
                        </div>
                        <div className="mt-3 flex items-center justify-between border-t border-[var(--paper-border)] pt-2.5">
                            <button
                                type="button"
                                data-test="time-clear"
                                className="cursor-pointer rounded-md px-1.5 py-0.5 text-xs font-semibold text-[var(--ink-muted)]"
                                onClick={() => {
                                    onChange('');
                                    onToggle(fieldKey);
                                }}
                            >
                                Clear (All Day)
                            </button>
                            <button
                                type="button"
                                data-test="time-done"
                                className="cursor-pointer rounded-md px-2 py-0.5 text-xs font-bold text-[var(--accent-ink)]"
                                onClick={() => onToggle(fieldKey)}
                            >
                                Done
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

/**
 * Formats an integer hundredths value as a plain decimal string for modal amount inputs.
 * @param cents - Amount in hundredths.
 * @returns Plain decimal string.
 */
function centsToInput(cents: number): string {
    return (cents / 100).toFixed(2);
}

/**
 * Renders the book-themed entry modal dialog (Transaction, Recurring Bill, Task, Event, Sticker Note, or New Profile).
 * @param props - Active modal request, accounts, custom categories, metadata, and completion callbacks.
 * @returns Modal dialog overlay.
 */
export function BookModal({
    request,
    accounts,
    extraCategories,
    meta,
    onUpdateMeta,
    onCreateProfile,
    onSaved,
    onClose,
}: {
    request: ModalRequest;
    accounts: Account[];
    extraCategories: string[];
    meta: WorkspaceMeta;
    onUpdateMeta: (updater: (prev: WorkspaceMeta) => WorkspaceMeta) => void;
    onCreateProfile: (name: string, icon: string) => void;
    onSaved: (createdDate?: string) => Promise<void>;
    onClose: () => void;
}) {
    const today = localDate(new Date());
    const isEdit = 'editing' in request && Boolean(request.editing);
    const [openDd, setOpenDd] = useState<string | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const isSaving = useRef(false); // known at once, while "busy" is known only after the next drawing
    const [asking, setAsking] = useState(false);
    // The entry was deleted in another window while it was being edited, so it can only be saved as a new one.
    const [isGone, setIsGone] = useState(false);
    // Accounts made for an entry that was then refused, so that the next try does not make them again.
    const madeAccounts = useRef<Partial<Record<'from' | 'to', Account>>>({});

    // Transaction draft state
    const txEdit = request.type === 'tx' ? request.editing : undefined;
    const [txKind, setTxKind] = useState<Transaction['kind']>(txEdit?.kind ?? 'expense');
    const [txAmount, setTxAmount] = useState(txEdit ? centsToInput(txEdit.amount) : '');
    const [txDate, setTxDate] = useState(txEdit?.date ?? today);
    const [txAccount, setTxAccount] = useState(txEdit?.accountId ?? accounts[0]?.id ?? '__custom_acc__');
    const [txToAccount, setTxToAccount] = useState(
        txEdit?.toAccountId ?? accounts[1]?.id ?? accounts[0]?.id ?? '__custom_acc__',
    );
    const [txCategory, setTxCategory] = useState(txEdit?.category ?? 'food');
    const [txNote, setTxNote] = useState(txEdit?.note ?? '');
    const [customAccName, setCustomAccName] = useState('');
    const [customAccIcon, setCustomAccIcon] = useState('💳');
    const [customToAccName, setCustomToAccName] = useState('');
    const [customToAccIcon, setCustomToAccIcon] = useState('🏦');
    const [customCatName, setCustomCatName] = useState('');
    const [customCatIcon, setCustomCatIcon] = useState('☕');

    // Bill (recurring) draft state
    const billEdit = request.type === 'bill' ? request.editing : undefined;
    const [billTitle, setBillTitle] = useState(billEdit?.name ?? '');
    const [billAmount, setBillAmount] = useState(billEdit ? centsToInput(billEdit.amount) : '');
    const [billKind, setBillKind] = useState<Recurring['kind']>(billEdit?.kind ?? 'expense');
    const [billEvery, setBillEvery] = useState<Recurring['every']>(billEdit?.every ?? 'monthly');
    const [billCategory, setBillCategory] = useState(billEdit?.category ?? 'utilities');
    const [billAccount, setBillAccount] = useState(billEdit?.accountId ?? accounts[0]?.id ?? '__custom_acc__');
    const [billStart, setBillStart] = useState(billEdit?.start ?? today);
    const [billEnd, setBillEnd] = useState(billEdit?.end ?? '');

    // Task draft state
    const taskEdit = request.type === 'task' ? request.editing : undefined;
    const [taskTitle, setTaskTitle] = useState(taskEdit?.title ?? '');
    const [taskPriority, setTaskPriority] = useState<Todo['priority']>(taskEdit?.priority ?? 'normal');
    const [taskDue, setTaskDue] = useState(taskEdit?.due ?? today);

    // Event draft state
    const evEdit = request.type === 'ev' ? request.editing : undefined;
    const [evTitle, setEvTitle] = useState(evEdit?.title ?? '');
    const [evDate, setEvDate] = useState(evEdit?.start ?? today);
    const [evTime, setEvTime] = useState(evEdit?.time ?? '');
    const [evEnd, setEvEnd] = useState(evEdit?.end ?? '');
    const [evRepeat, setEvRepeat] = useState<Event['repeat']>(evEdit?.repeat ?? 'none');

    // Note draft state
    const noteEdit = request.type === 'note' ? request.editing : undefined;
    const [noteTitle, setNoteTitle] = useState(noteEdit?.title ?? '');
    const [noteBody, setNoteBody] = useState(noteEdit?.body ?? '');
    const [noteColorIdx, setNoteColorIdx] = useState(request.type === 'note' ? request.colorIdx : 0);

    // Profile draft state
    const [profName, setProfName] = useState('');
    const [profIcon, setProfIcon] = useState('📔');

    const fields = JSON.stringify([
        [txKind, txAmount, txDate, txAccount, txToAccount, txCategory, txNote],
        [customAccName, customAccIcon, customToAccName, customToAccIcon, customCatName, customCatIcon],
        [billTitle, billAmount, billKind, billEvery, billCategory, billAccount, billStart, billEnd],
        [taskTitle, taskPriority, taskDue, evTitle, evDate, evTime, evRepeat, evEnd],
        [noteTitle, noteBody, noteColorIdx, profName, profIcon],
    ]);
    const [firstFields] = useState(fields);

    const askToClose = () => {
        if (isGone || fields !== firstFields) setAsking(true);
        else onClose();
    };

    const dialog = useRef<HTMLDialogElement>(null);
    const opener = useRef<HTMLElement>(null); // button of the list or calendar that is open, or was open last

    // The browser keeps the focus inside, and gives it back to the button that opened the dialog.
    useLayoutEffect(() => {
        const element = dialog.current!;
        element.showModal();
        element.querySelector<HTMLElement>('form input, form textarea')!.focus();
        return () => element.close();
    }, []);

    // A choice that was pressed is gone with its list, so the button of the list takes the focus.
    useLayoutEffect(() => {
        if (openDd) opener.current = dialog.current!.querySelector('form [aria-expanded="true"]');
        else if (document.activeElement!.matches('body, dialog')) opener.current!.focus();
    }, [openDd]);

    const onKeyDown = (ev: KeyboardEvent) => {
        if (ev.key !== 'Escape' || asking) return;
        ev.preventDefault();
        if (openDd) setOpenDd(null);
        else askToClose();
    };

    const toggleDd = (key: string) => setOpenDd((cur) => (cur === key ? null : key));

    const categoryListFor = (kind: Transaction['kind']) => {
        const base = TYPE_CATEGORIES[kind];
        return [...new Set([...base, ...extraCategories.map((c) => c.toLowerCase())])];
    };

    /**
     * Makes the account that is typed into the form, or gives the one that an earlier try made.
     * @param side - Which account of the entry it is.
     * @param name - Its name.
     * @param type - Its type.
     * @returns The account.
     */
    const makeAccount = async (side: 'from' | 'to', name: string, type: Account['type']) => {
        const made = madeAccounts.current[side];
        if (made?.name === name) return made;
        const account = made
            ? await api<Account>(`/accounts/${made.id}`, 'PATCH', { name })
            : await api<Account>('/accounts', 'POST', { name, type, opening: 0 });
        madeAccounts.current[side] = account;
        return account;
    };

    /**
     * Submits the active modal form to the API and updates workspace metadata when needed.
     * @param ev - Form submit event.
     */
    const submit = async (ev: FormEvent<HTMLFormElement>) => {
        ev.preventDefault();
        if (isSaving.current) return;
        isSaving.current = true;
        setBusy(true);
        setError('');
        try {
            if (request.type === 'profile') {
                const trimmed = profName.trim();
                if (!trimmed) {
                    setError('Enter a profile name.');
                    return;
                }
                onCreateProfile(trimmed, profIcon);
                onClose();
                return;
            }

            if (request.type === 'tx') {
                const cents = parseAmount(txAmount);
                if (!cents || cents <= 0) {
                    setError('Enter a valid positive amount.');
                    return;
                }
                if (txAccount === '__custom_acc__' && !customAccName.trim()) {
                    setError('Enter a custom account name.');
                    return;
                }
                if (txKind === 'transfer') {
                    if (txToAccount === '__custom_acc__' && !customToAccName.trim()) {
                        setError('Enter a custom destination account name.');
                        return;
                    }
                    if (txAccount !== '__custom_acc__' && txAccount === txToAccount) {
                        setError('Choose a different To Account for a transfer.');
                        return;
                    }
                }
                if (txCategory === '__custom__' && !customCatName.trim()) {
                    setError('Enter a custom category name.');
                    return;
                }
                let fromId = txAccount;
                if (fromId === '__custom_acc__') {
                    const created = await makeAccount('from', customAccName.trim(), 'bank');
                    fromId = created.id;
                    onUpdateMeta((m) => ({ ...m, accountIcons: { ...m.accountIcons, [created.id]: customAccIcon } }));
                }
                let toId: string | undefined;
                if (txKind === 'transfer') {
                    toId = txToAccount;
                    if (toId === '__custom_acc__') {
                        const created = await makeAccount('to', customToAccName.trim(), 'savings');
                        toId = created.id;
                        onUpdateMeta((m) => ({
                            ...m,
                            accountIcons: { ...m.accountIcons, [created.id]: customToAccIcon },
                        }));
                    }
                }
                let cat = txCategory;
                if (cat === '__custom__') {
                    cat = customCatName.trim().toLowerCase();
                    onUpdateMeta((m) => ({ ...m, categoryIcons: { ...m.categoryIcons, [cat]: customCatIcon } }));
                }
                if (txEdit && !isGone) {
                    await api(
                        `/transactions/${txEdit.id}`,
                        'PATCH',
                        changedFields(txEdit, {
                            date: txDate,
                            kind: txKind,
                            amount: cents,
                            accountId: fromId,
                            toAccountId: txKind === 'transfer' ? toId : null,
                            category: cat,
                            note: txNote.trim(),
                        }),
                    );
                } else {
                    await api('/transactions', 'POST', {
                        date: txDate,
                        kind: txKind,
                        amount: cents,
                        accountId: fromId,
                        toAccountId: txKind === 'transfer' ? toId : undefined,
                        category: cat,
                        note: txNote.trim(),
                    });
                }
                await onSaved(txEdit ? undefined : txDate);
                onClose();
                return;
            }

            if (request.type === 'bill') {
                const cents = parseAmount(billAmount);
                if (!cents || cents <= 0) {
                    setError('Enter a valid positive amount.');
                    return;
                }
                let accId = billAccount;
                if (accId === '__custom_acc__') {
                    const name = customAccName.trim() || 'Bank';
                    const created = await makeAccount('from', name, 'bank');
                    accId = created.id;
                }
                let cat = billCategory;
                if (cat === '__custom__') {
                    cat = customCatName.trim().toLowerCase();
                    if (!cat) {
                        setError('Enter a custom category name.');
                        return;
                    }
                    onUpdateMeta((m) => ({ ...m, categoryIcons: { ...m.categoryIcons, [cat]: customCatIcon } }));
                }
                const payload = {
                    name: billTitle.trim(),
                    kind: billKind,
                    amount: cents,
                    accountId: accId,
                    category: cat,
                    every: billEvery,
                    start: billStart,
                };
                if (billEdit && !isGone) {
                    const changed = changedFields(billEdit, { ...payload, end: billEnd || null });
                    await api(`/recurring/${billEdit.id}`, 'PATCH', changed);
                } else {
                    await api('/recurring', 'POST', { ...payload, end: billEnd || undefined });
                }
                await onSaved();
                onClose();
                return;
            }

            if (request.type === 'task') {
                if (taskEdit && !isGone) {
                    await api(
                        `/todos/${taskEdit.id}`,
                        'PATCH',
                        changedFields(taskEdit, {
                            title: taskTitle.trim(),
                            priority: taskPriority,
                            due: taskDue || null,
                        }),
                    );
                } else {
                    await api('/todos', 'POST', {
                        title: taskTitle.trim(),
                        priority: taskPriority,
                        due: taskDue || undefined,
                        done: false,
                    });
                }
                await onSaved();
                onClose();
                return;
            }

            if (request.type === 'ev') {
                if (evEdit && !isGone) {
                    await api(
                        `/events/${evEdit.id}`,
                        'PATCH',
                        changedFields(evEdit, {
                            title: evTitle.trim(),
                            start: evDate,
                            time: evTime || null,
                            repeat: evRepeat,
                            end: (evRepeat !== 'none' && evEnd) || null,
                        }),
                    );
                } else {
                    await api('/events', 'POST', {
                        title: evTitle.trim(),
                        start: evDate,
                        time: evTime || undefined,
                        repeat: evRepeat,
                        end: (evRepeat !== 'none' && evEnd) || undefined,
                    });
                }
                await onSaved();
                onClose();
                return;
            }

            // request.type === 'note'
            if (noteEdit && !isGone) {
                await api(
                    `/notes/${noteEdit.id}`,
                    'PATCH',
                    changedFields(noteEdit, {
                        title: noteTitle.trim(),
                        body: noteBody,
                    }),
                );
                onUpdateMeta((m) => ({ ...m, noteColors: { ...m.noteColors, [noteEdit.id]: noteColorIdx } }));
            } else {
                const created = await api<Note>('/notes', 'POST', {
                    title: noteTitle.trim(),
                    body: noteBody,
                    pinned: false,
                });
                onUpdateMeta((m) => ({ ...m, noteColors: { ...m.noteColors, [created.id]: noteColorIdx } }));
            }
            await onSaved();
            onClose();
        } catch (err) {
            if (isEdit && !isGone && err instanceof ApiError && err.status === 404) {
                setIsGone(true);
                setError('This entry was deleted in another window. You can save it as a new one.');
            } else {
                setError((err as Error).message);
            }
        } finally {
            isSaving.current = false;
            setBusy(false);
        }
    };

    const titles: Record<ModalRequest['type'], [string, string, string]> = {
        tx: ['New Transaction', 'Edit Transaction', 'Add Transaction'],
        bill: ['New Recurring Payment', 'Edit Recurring Payment', 'Add Recurring'],
        task: ['New Task', 'Edit Task', 'Add Task'],
        ev: ['New Event', 'Edit Event', 'Add Event'],
        note: ['Stick New Note', 'Edit Sticker Note', 'Stick to Board'],
        profile: ['New Journal Profile', 'New Journal Profile', 'Create Profile'],
    };
    const [newHeading, editHeading, addBtnLabel] = titles[request.type];
    const modalHeading = isEdit ? editHeading : newHeading;
    const submitLabel = isGone ? 'Save as New' : isEdit ? 'Save Changes' : addBtnLabel;

    const accOptions: DropdownOption[] = [
        ...accounts.map((a) => ({ value: a.id, label: a.name, icon: iconForAccount(a, meta) })),
        { value: '__custom_acc__', label: 'Custom Account…', icon: '＋', isAction: true },
    ];

    return (
        <dialog
            ref={dialog}
            data-test="modal-backdrop"
            aria-label={modalHeading}
            className="fixed inset-0 m-0 flex h-dvh max-h-none w-screen max-w-none items-start justify-center overflow-y-auto bg-slate-950/55 p-3 py-6 text-[var(--ink)] backdrop-blur-xs sm:items-center sm:p-4"
            onKeyDown={onKeyDown}
            onCancel={(ev) => {
                ev.preventDefault();
                askToClose();
            }}
            onClick={(ev) => {
                if (ev.target === ev.currentTarget) askToClose();
            }}
        >
            <div className="my-auto w-full max-w-md">
                <div
                    className={`modal-panel overflow-visible rounded-2xl p-4 sm:p-5 ${isEdit ? 'is-editing' : ''}`}
                    onClick={() => {
                        if (openDd) setOpenDd(null);
                    }}
                >
                    <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--paper-border)] pb-2.5">
                        <div className="flex min-w-0 items-center gap-2">
                            <h2 className="truncate font-serif text-base font-bold sm:text-lg">{modalHeading}</h2>
                            {isEdit ? (
                                <span
                                    className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold text-white"
                                    style={{ background: 'var(--edit-border)' }}
                                >
                                    Editing Entry
                                </span>
                            ) : (
                                <span
                                    className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold"
                                    style={{ background: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
                                >
                                    New Entry
                                </span>
                            )}
                        </div>
                        <button
                            type="button"
                            data-test="modal-close"
                            aria-label="Close dialog"
                            className="shrink-0 cursor-pointer rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2 py-0.5 text-xs font-bold"
                            onClick={askToClose}
                        >
                            ✕
                        </button>
                    </div>

                    {error && (
                        <p
                            role="alert"
                            data-test="modal-error"
                            className="mb-2.5 rounded-lg bg-[var(--error-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--error-ink)]"
                        >
                            {error}
                        </p>
                    )}

                    <form data-test="modal-form" onSubmit={(ev) => void submit(ev)}>
                        {request.type === 'tx' && (
                            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                                <BookSelectField
                                    fieldKey="kind"
                                    label="Type"
                                    options={[
                                        { value: 'expense', label: 'Expense', icon: '💸' },
                                        { value: 'income', label: 'Income', icon: '💰' },
                                        { value: 'transfer', label: 'Transfer', icon: '⇄' },
                                    ]}
                                    value={txKind}
                                    openKey={openDd}
                                    onToggle={toggleDd}
                                    onPick={(val) => {
                                        const nextKind = val as Transaction['kind'];
                                        setTxKind(nextKind);
                                        const validCats = categoryListFor(nextKind);
                                        if (txCategory !== '__custom__' && !validCats.includes(txCategory)) {
                                            setTxCategory(validCats[0]);
                                        }
                                        setOpenDd(null);
                                    }}
                                />
                                <label
                                    className="block text-[11px] font-semibold tracking-wide uppercase"
                                    style={{ color: 'var(--ink-muted)' }}
                                >
                                    Amount
                                    <input
                                        name="amount"
                                        data-test="tx-amount"
                                        inputMode="decimal"
                                        required
                                        placeholder="0.00"
                                        value={txAmount}
                                        onChange={(e) => setTxAmount(e.target.value)}
                                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 font-mono text-sm normal-case text-[var(--ink)]"
                                    />
                                </label>
                                <BookSelectField
                                    fieldKey="account"
                                    label={txKind === 'transfer' ? 'From Account' : 'Account'}
                                    options={accOptions}
                                    value={txAccount}
                                    openKey={openDd}
                                    onToggle={toggleDd}
                                    onPick={(val) => {
                                        setTxAccount(val);
                                        setOpenDd(null);
                                    }}
                                />
                                {txKind === 'transfer' ? (
                                    <BookSelectField
                                        fieldKey="toAccount"
                                        label="To Account"
                                        options={accOptions}
                                        value={txToAccount}
                                        openKey={openDd}
                                        onToggle={toggleDd}
                                        onPick={(val) => {
                                            setTxToAccount(val);
                                            setOpenDd(null);
                                        }}
                                    />
                                ) : (
                                    <BookDateField
                                        fieldKey="date"
                                        label="Date"
                                        value={txDate}
                                        align="right"
                                        openKey={openDd}
                                        onToggle={toggleDd}
                                        onPick={(iso) => {
                                            setTxDate(iso);
                                            setOpenDd(null);
                                        }}
                                    />
                                )}
                                {txAccount === '__custom_acc__' && (
                                    <div className="col-span-2 rounded-xl border border-[var(--paper-border)] bg-[var(--paper-left)] p-2.5">
                                        <p className="mb-1.5 text-[10px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">
                                            Custom Account &amp; Icon
                                        </p>
                                        <div className="mb-2 grid grid-cols-6 gap-1">
                                            {ACCOUNT_ICON_CHOICES.map((ic) => (
                                                <button
                                                    key={ic}
                                                    type="button"
                                                    aria-label={`Account icon ${ic}`}
                                                    aria-pressed={customAccIcon === ic}
                                                    className="flex h-7 cursor-pointer items-center justify-center rounded-lg border text-sm"
                                                    style={
                                                        customAccIcon === ic
                                                            ? {
                                                                  background: 'var(--accent-soft)',
                                                                  borderColor: 'var(--accent)',
                                                              }
                                                            : {
                                                                  background: 'var(--paper-card)',
                                                                  borderColor: 'var(--paper-border)',
                                                              }
                                                    }
                                                    onClick={() => setCustomAccIcon(ic)}
                                                >
                                                    {ic}
                                                </button>
                                            ))}
                                        </div>
                                        <input
                                            data-test="custom-account-name"
                                            required
                                            value={customAccName}
                                            onChange={(e) => setCustomAccName(e.target.value)}
                                            placeholder="e.g. Credit Card, UPI, Savings"
                                            className="w-full rounded-xl border border-[var(--accent)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm text-[var(--ink)]"
                                        />
                                    </div>
                                )}
                                {txKind === 'transfer' && txToAccount === '__custom_acc__' && (
                                    <div className="col-span-2 rounded-xl border border-[var(--paper-border)] bg-[var(--paper-left)] p-2.5">
                                        <p className="mb-1.5 text-[10px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">
                                            Custom To Account &amp; Icon
                                        </p>
                                        <div className="mb-2 grid grid-cols-6 gap-1">
                                            {ACCOUNT_ICON_CHOICES.map((ic) => (
                                                <button
                                                    key={ic}
                                                    type="button"
                                                    aria-label={`To account icon ${ic}`}
                                                    aria-pressed={customToAccIcon === ic}
                                                    className="flex h-7 cursor-pointer items-center justify-center rounded-lg border text-sm"
                                                    style={
                                                        customToAccIcon === ic
                                                            ? {
                                                                  background: 'var(--accent-soft)',
                                                                  borderColor: 'var(--accent)',
                                                              }
                                                            : {
                                                                  background: 'var(--paper-card)',
                                                                  borderColor: 'var(--paper-border)',
                                                              }
                                                    }
                                                    onClick={() => setCustomToAccIcon(ic)}
                                                >
                                                    {ic}
                                                </button>
                                            ))}
                                        </div>
                                        <input
                                            data-test="custom-to-account-name"
                                            required
                                            value={customToAccName}
                                            onChange={(e) => setCustomToAccName(e.target.value)}
                                            placeholder="e.g. Emergency Fund, Brokerage"
                                            className="w-full rounded-xl border border-[var(--accent)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm text-[var(--ink)]"
                                        />
                                    </div>
                                )}
                                <div className={txKind === 'transfer' ? '' : 'col-span-2'}>
                                    <BookSelectField
                                        fieldKey="category"
                                        label="Category"
                                        options={[
                                            ...categoryListFor(txKind).map((c) => ({
                                                value: c,
                                                label: displayLabel(c),
                                                icon: iconForCategory(c, meta),
                                            })),
                                            {
                                                value: '__custom__',
                                                label: 'Custom Category…',
                                                icon: '＋',
                                                isAction: true,
                                            },
                                        ]}
                                        value={txCategory}
                                        openKey={openDd}
                                        onToggle={toggleDd}
                                        onPick={(val) => {
                                            setTxCategory(val);
                                            setOpenDd(null);
                                        }}
                                    />
                                </div>
                                {txKind === 'transfer' && (
                                    <BookDateField
                                        fieldKey="date"
                                        label="Date"
                                        value={txDate}
                                        align="right"
                                        openKey={openDd}
                                        onToggle={toggleDd}
                                        onPick={(iso) => {
                                            setTxDate(iso);
                                            setOpenDd(null);
                                        }}
                                    />
                                )}
                                {txCategory === '__custom__' && (
                                    <div className="col-span-2 rounded-xl border border-[var(--paper-border)] bg-[var(--paper-left)] p-2.5">
                                        <p className="mb-1.5 text-[10px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">
                                            Custom Category &amp; Icon
                                        </p>
                                        <div className="mb-2 grid grid-cols-6 gap-1">
                                            {CATEGORY_ICON_CHOICES.map((ic) => (
                                                <button
                                                    key={ic}
                                                    type="button"
                                                    aria-label={`Category icon ${ic}`}
                                                    aria-pressed={customCatIcon === ic}
                                                    className="flex h-7 cursor-pointer items-center justify-center rounded-lg border text-sm"
                                                    style={
                                                        customCatIcon === ic
                                                            ? {
                                                                  background: 'var(--accent-soft)',
                                                                  borderColor: 'var(--accent)',
                                                              }
                                                            : {
                                                                  background: 'var(--paper-card)',
                                                                  borderColor: 'var(--paper-border)',
                                                              }
                                                    }
                                                    onClick={() => setCustomCatIcon(ic)}
                                                >
                                                    {ic}
                                                </button>
                                            ))}
                                        </div>
                                        <input
                                            data-test="custom-category-name"
                                            required
                                            value={customCatName}
                                            onChange={(e) => setCustomCatName(e.target.value)}
                                            placeholder="e.g. Pets, Coffee, Gym"
                                            className="w-full rounded-xl border border-[var(--accent)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm text-[var(--ink)]"
                                        />
                                    </div>
                                )}
                                <label
                                    className="col-span-2 block text-[11px] font-semibold tracking-wide uppercase"
                                    style={{ color: 'var(--ink-muted)' }}
                                >
                                    Note
                                    <input
                                        name="note"
                                        data-test="tx-note"
                                        value={txNote}
                                        onChange={(e) => setTxNote(e.target.value)}
                                        placeholder="Optional description"
                                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm normal-case text-[var(--ink)]"
                                    />
                                </label>
                            </div>
                        )}

                        {request.type === 'bill' && (
                            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                                <label
                                    className="col-span-2 block text-[11px] font-semibold tracking-wide uppercase"
                                    style={{ color: 'var(--ink-muted)' }}
                                >
                                    Payment Name
                                    <input
                                        name="title"
                                        data-test="bill-title"
                                        required
                                        value={billTitle}
                                        onChange={(e) => setBillTitle(e.target.value)}
                                        placeholder="e.g. Rent, Broadband, Gym"
                                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm normal-case text-[var(--ink)]"
                                    />
                                </label>
                                <BookSelectField
                                    fieldKey="billKind"
                                    label="Type"
                                    options={[
                                        { value: 'expense', label: 'Expense', icon: '💸' },
                                        { value: 'income', label: 'Income', icon: '💰' },
                                    ]}
                                    value={billKind}
                                    openKey={openDd}
                                    onToggle={toggleDd}
                                    onPick={(val) => {
                                        const kind = val as Recurring['kind'];
                                        setBillKind(kind);
                                        // A category that the other type does not have would make no sense there.
                                        if (!categoryListFor(kind).includes(billCategory)) {
                                            setBillCategory(TYPE_CATEGORIES[kind][0]);
                                        }
                                        setOpenDd(null);
                                    }}
                                />
                                <label
                                    className="block text-[11px] font-semibold tracking-wide uppercase"
                                    style={{ color: 'var(--ink-muted)' }}
                                >
                                    Amount
                                    <input
                                        name="amount"
                                        data-test="bill-amount"
                                        inputMode="decimal"
                                        required
                                        placeholder="0.00"
                                        value={billAmount}
                                        onChange={(e) => setBillAmount(e.target.value)}
                                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 font-mono text-sm normal-case text-[var(--ink)]"
                                    />
                                </label>
                                <BookSelectField
                                    fieldKey="every"
                                    label="Repeats"
                                    options={[
                                        { value: 'weekly', label: 'Weekly', icon: '📅' },
                                        { value: 'monthly', label: 'Monthly', icon: '🗓️' },
                                        { value: 'yearly', label: 'Yearly', icon: '📆' },
                                    ]}
                                    value={billEvery}
                                    openKey={openDd}
                                    onToggle={toggleDd}
                                    onPick={(val) => {
                                        setBillEvery(val as Recurring['every']);
                                        setOpenDd(null);
                                    }}
                                />
                                <BookSelectField
                                    fieldKey="category"
                                    label="Category"
                                    options={[
                                        ...categoryListFor(billKind).map((c) => ({
                                            value: c,
                                            label: displayLabel(c),
                                            icon: iconForCategory(c, meta),
                                        })),
                                        { value: '__custom__', label: 'Custom Category…', icon: '＋', isAction: true },
                                    ]}
                                    value={billCategory}
                                    openKey={openDd}
                                    onToggle={toggleDd}
                                    onPick={(val) => {
                                        setBillCategory(val);
                                        setOpenDd(null);
                                    }}
                                />
                                <BookDateField
                                    fieldKey="due"
                                    label="Next Due Date"
                                    value={billStart}
                                    align="left"
                                    openKey={openDd}
                                    onToggle={toggleDd}
                                    onPick={(iso) => {
                                        setBillStart(iso);
                                        setOpenDd(null);
                                    }}
                                />
                                <BookDateField
                                    fieldKey="end"
                                    label="Last Date"
                                    value={billEnd}
                                    align="right"
                                    allowClear
                                    openKey={openDd}
                                    onToggle={toggleDd}
                                    onPick={(iso) => {
                                        setBillEnd(iso);
                                        setOpenDd(null);
                                    }}
                                />
                                {accounts.length > 1 && (
                                    <div className="col-span-2">
                                        <BookSelectField
                                            fieldKey="billAccount"
                                            label="Account"
                                            options={accounts.map((a) => ({
                                                value: a.id,
                                                label: a.name,
                                                icon: iconForAccount(a, meta),
                                            }))}
                                            value={billAccount}
                                            openKey={openDd}
                                            onToggle={toggleDd}
                                            onPick={(val) => {
                                                setBillAccount(val);
                                                setOpenDd(null);
                                            }}
                                        />
                                    </div>
                                )}
                                {billCategory === '__custom__' && (
                                    <div className="col-span-2 rounded-xl border border-[var(--paper-border)] bg-[var(--paper-left)] p-2.5">
                                        <p className="mb-1.5 text-[10px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">
                                            Custom Category &amp; Icon
                                        </p>
                                        <input
                                            data-test="custom-category-name"
                                            required
                                            value={customCatName}
                                            onChange={(e) => setCustomCatName(e.target.value)}
                                            placeholder="e.g. Subscriptions, Hosting"
                                            className="w-full rounded-xl border border-[var(--accent)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm text-[var(--ink)]"
                                        />
                                    </div>
                                )}
                            </div>
                        )}

                        {request.type === 'task' && (
                            <div className="space-y-3">
                                <label
                                    className="block text-[11px] font-semibold tracking-wide uppercase"
                                    style={{ color: 'var(--ink-muted)' }}
                                >
                                    Task Title
                                    <input
                                        name="title"
                                        data-test="task-title"
                                        required
                                        value={taskTitle}
                                        onChange={(e) => setTaskTitle(e.target.value)}
                                        placeholder="e.g. Renew bike insurance"
                                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm normal-case text-[var(--ink)]"
                                    />
                                </label>
                                <div className="grid grid-cols-2 gap-2.5">
                                    <BookSelectField
                                        fieldKey="priority"
                                        label="Priority"
                                        options={[
                                            { value: 'high', label: 'High', icon: '🔥' },
                                            { value: 'normal', label: 'Normal', icon: '⭐' },
                                            { value: 'low', label: 'Low', icon: '🌿' },
                                        ]}
                                        value={taskPriority}
                                        openKey={openDd}
                                        onToggle={toggleDd}
                                        onPick={(val) => {
                                            setTaskPriority(val as Todo['priority']);
                                            setOpenDd(null);
                                        }}
                                    />
                                    <BookDateField
                                        fieldKey="taskDue"
                                        label="Due Date"
                                        value={taskDue}
                                        align="right"
                                        allowClear
                                        openKey={openDd}
                                        onToggle={toggleDd}
                                        onPick={(iso) => {
                                            setTaskDue(iso);
                                            setOpenDd(null);
                                        }}
                                    />
                                </div>
                            </div>
                        )}

                        {request.type === 'ev' && (
                            <div className="space-y-3">
                                <label
                                    className="block text-[11px] font-semibold tracking-wide uppercase"
                                    style={{ color: 'var(--ink-muted)' }}
                                >
                                    Title
                                    <input
                                        name="title"
                                        data-test="event-title"
                                        required
                                        value={evTitle}
                                        onChange={(e) => setEvTitle(e.target.value)}
                                        placeholder="e.g. Design Review"
                                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm normal-case text-[var(--ink)]"
                                    />
                                </label>
                                <div className="grid grid-cols-2 gap-2.5">
                                    <BookDateField
                                        fieldKey="evDate"
                                        label="Date"
                                        value={evDate}
                                        align="left"
                                        openKey={openDd}
                                        onToggle={toggleDd}
                                        onPick={(iso) => {
                                            setEvDate(iso);
                                            setOpenDd(null);
                                        }}
                                    />
                                    <BookTimeField
                                        fieldKey="evTime"
                                        label="Time"
                                        value={evTime}
                                        openKey={openDd}
                                        onToggle={toggleDd}
                                        onChange={setEvTime}
                                    />
                                </div>
                                <BookSelectField
                                    fieldKey="repeat"
                                    label="Repeats"
                                    options={[
                                        { value: 'none', label: 'None', icon: '🚫' },
                                        { value: 'daily', label: 'Daily', icon: '🔁' },
                                        { value: 'weekly', label: 'Weekly', icon: '📅' },
                                        { value: 'monthly', label: 'Monthly', icon: '🗓️' },
                                        { value: 'yearly', label: 'Yearly', icon: '📆' },
                                    ]}
                                    value={evRepeat}
                                    openKey={openDd}
                                    onToggle={toggleDd}
                                    onPick={(val) => {
                                        setEvRepeat(val as Event['repeat']);
                                        setOpenDd(null);
                                    }}
                                />
                                {evRepeat !== 'none' && (
                                    <BookDateField
                                        fieldKey="evEnd"
                                        label="Repeat until"
                                        value={evEnd}
                                        align="left"
                                        allowClear
                                        openKey={openDd}
                                        onToggle={toggleDd}
                                        onPick={(iso) => {
                                            setEvEnd(iso);
                                            setOpenDd(null);
                                        }}
                                    />
                                )}
                            </div>
                        )}

                        {request.type === 'note' && (
                            <div className="space-y-3">
                                <label
                                    className="block text-[11px] font-semibold tracking-wide uppercase"
                                    style={{ color: 'var(--ink-muted)' }}
                                >
                                    Title
                                    <input
                                        name="title"
                                        data-test="note-title"
                                        required
                                        value={noteTitle}
                                        onChange={(e) => setNoteTitle(e.target.value)}
                                        placeholder="Quick idea..."
                                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm normal-case text-[var(--ink)]"
                                    />
                                </label>
                                <label
                                    className="block text-[11px] font-semibold tracking-wide uppercase"
                                    style={{ color: 'var(--ink-muted)' }}
                                >
                                    Text
                                    <textarea
                                        name="body"
                                        data-test="note-body"
                                        rows={4}
                                        value={noteBody}
                                        onChange={(e) => setNoteBody(e.target.value)}
                                        placeholder="Write your sticky note..."
                                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm normal-case text-[var(--ink)]"
                                    />
                                </label>
                                <div>
                                    <p className="mb-1.5 text-[11px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">
                                        Sticker Color
                                    </p>
                                    <div className="flex gap-2">
                                        {STICKY_COLORS.map((c, idx) => (
                                            <button
                                                key={c.name}
                                                type="button"
                                                data-test={`note-color-${idx}`}
                                                aria-label={c.name}
                                                aria-pressed={noteColorIdx === idx}
                                                title={c.name}
                                                className={`h-7 w-7 cursor-pointer rounded-full border-2 ${noteColorIdx === idx ? 'ring-2 ring-offset-2' : ''}`}
                                                style={{
                                                    background: c.bg,
                                                    borderColor: c.border,
                                                }}
                                                onClick={() => setNoteColorIdx(idx)}
                                            />
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {request.type === 'profile' && (
                            <div className="space-y-3.5">
                                <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                                    Each profile keeps its own separate ledger, schedule, tasks, and sticky notes.
                                </p>
                                <div>
                                    <p className="mb-1.5 text-[11px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">
                                        Choose Icon
                                    </p>
                                    <div className="grid grid-cols-6 gap-1.5">
                                        {PROFILE_ICONS.map((ic) => (
                                            <button
                                                key={ic}
                                                type="button"
                                                data-test={`profile-icon-${ic}`}
                                                aria-label={`Choose icon ${ic}`}
                                                aria-pressed={profIcon === ic}
                                                className="flex h-9 cursor-pointer items-center justify-center rounded-xl border text-base"
                                                style={
                                                    profIcon === ic
                                                        ? {
                                                              background: 'var(--accent-soft)',
                                                              borderColor: 'var(--accent)',
                                                          }
                                                        : {
                                                              background: 'var(--paper-card)',
                                                              borderColor: 'var(--paper-border)',
                                                          }
                                                }
                                                onClick={() => setProfIcon(ic)}
                                            >
                                                {ic}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <label
                                    className="block text-[11px] font-semibold tracking-wide uppercase"
                                    style={{ color: 'var(--ink-muted)' }}
                                >
                                    Profile Name
                                    <input
                                        name="name"
                                        data-test="profile-name"
                                        required
                                        value={profName}
                                        onChange={(e) => setProfName(e.target.value)}
                                        placeholder="e.g. Business Ledger, Family Budget"
                                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm normal-case text-[var(--ink)]"
                                    />
                                </label>
                            </div>
                        )}

                        <div className="mt-4 flex items-center justify-end gap-2 border-t border-[var(--paper-border)] pt-3">
                            <button
                                type="button"
                                data-test="modal-cancel"
                                className="cursor-pointer rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-3.5 py-1.5 text-xs font-semibold"
                                onClick={askToClose}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                data-test="modal-submit"
                                aria-disabled={busy}
                                className="cursor-pointer aria-disabled:cursor-wait aria-disabled:opacity-70 rounded-xl px-4 py-1.5 text-xs font-semibold text-white shadow-xs"
                                style={{ background: isEdit ? 'var(--edit-border)' : 'var(--accent-btn)' }}
                            >
                                {submitLabel}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
            {asking && (
                <ConfirmDialog
                    question={{ text: 'Discard what you typed?', yes: 'Discard', no: 'Keep editing', onYes: onClose }}
                    onClose={() => setAsking(false)}
                />
            )}
        </dialog>
    );
}
