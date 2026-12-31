import { useState, type FormEvent, type ReactNode } from 'react';
import { monthSummary, yearSummary, type Due } from '../../shared/budget';
import { addMonths, localDate } from '../../shared/dates';
import { formatMoney, parseAmount } from '../../shared/money';
import { ACCOUNT_TYPES, type Account, type Recurring } from '../../shared/schemas';
import { api } from './api';
import { displayLabel, iconForAccount, iconForCategory, MONTHS_LONG, MONTHS_SHORT } from './BookModal';
import type { AccountWithBalance, BookData } from './BookSpreads';
import { BUTTON, INPUT, QUIET_BUTTON, useLock, type SaveChange } from './forms';
import { EditIcon, TrashIcon } from './icons';
import type { WorkspaceMeta } from './profiles';

const CARD = 'journal-card rounded-xl p-3';
const LIST = 'space-y-1.5 pr-0.5 lg:min-h-0 lg:overflow-y-auto';
const ROW =
    'flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg border border-[var(--paper-border)] px-2.5 py-1.5';
const NAME = 'truncate text-xs font-semibold sm:text-[13px]';
const DETAIL = 'truncate font-mono text-[10.5px] text-[var(--ink-muted)]';
const AMOUNT = 'mr-0.5 font-mono text-xs font-bold whitespace-nowrap tabular-nums';
const HEADING = 'mb-2 font-serif text-sm font-bold sm:text-base';

const nothing = (text: string) => (
    <p data-test="empty" className="py-2 text-center text-xs text-[var(--ink-muted)]">
        {text}
    </p>
);

/**
 * The two buttons at the end of a row.
 * @param props - Name of the entry, and what to do.
 * @returns The buttons.
 */
function RowButtons({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
    return (
        <>
            <button type="button" aria-label={`Edit ${name}`} title="Edit" className="icon-action" onClick={onEdit}>
                <EditIcon />
            </button>
            <button
                type="button"
                data-test="delete"
                aria-label={`Delete ${name}`}
                title="Delete"
                className="icon-action icon-action-danger"
                onClick={onDelete}
            >
                <TrashIcon />
            </button>
        </>
    );
}

/**
 * Picks a month by one step, from the browser's own picker, or by typing it.
 * @param props - The month shown, as YYYY-MM, and what to do with another one.
 * @returns The picker.
 */
function MonthPicker({ month, onPick }: { month: string; onPick: (month: string) => void }) {
    // Firefox and Safari on a computer show a text box, so what is typed is kept until it is a whole month.
    const [typed, setTyped] = useState(month);

    const step = (months: number) => {
        const next = addMonths(`${month}-01`, months).slice(0, 7);
        setTyped(next);
        onPick(next);
    };
    const arrow = (months: number, label: string, sign: string) => (
        <button type="button" aria-label={label} className={QUIET_BUTTON} onClick={() => step(months)}>
            {sign}
        </button>
    );

    return (
        <div className="mb-2 flex shrink-0 items-center gap-1.5 lg:pl-3">
            {arrow(-1, 'Previous month', '‹')}
            <input
                type="month"
                data-test="month"
                aria-label="Month"
                value={typed}
                className={`${INPUT} max-w-48`}
                onChange={(event) => {
                    // An emptied box means this month. It is left empty, so another can be typed.
                    const value = event.target.value || localDate(new Date()).slice(0, 7);

                    setTyped(event.target.value);
                    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) onPick(value);
                }}
                onBlur={() => setTyped(month)}
            />
            {arrow(1, 'Next month', '›')}
        </div>
    );
}

/**
 * Builds the Month page: what came in, what went out and what is still to pay, beside the twelve months of the year.
 * @param props - The book, the month, what to show while it loads, and what to do.
 * @returns The left and the right page.
 */
export function monthPages({
    data,
    month,
    waiting,
    onPick,
    onPay,
}: {
    data: BookData;
    month: string;
    waiting: ReactNode;
    onPick: (month: string) => void;
    onPay: (due: Due) => void;
}) {
    const money = (cents: number) => formatMoney(cents, data.settings.currency);
    const summary = monthSummary(data, month);
    const year = yearSummary(data, month.slice(0, 4));
    const totals = [
        { test: 'income', label: 'Received', amount: summary.income },
        { test: 'expense', label: 'Spent', amount: summary.expense },
        { test: 'net', label: 'Left over', amount: summary.net },
        { test: 'to-pay', label: 'Still to pay', amount: summary.stillToPay },
    ];

    return {
        left: (
            <>
                <MonthPicker month={month} onPick={onPick} />
                {waiting ?? (
                    <>
                        <div className="mb-2.5 grid shrink-0 grid-cols-2 gap-2">
                            {totals.map(({ test, label, amount }) => (
                                <div key={test} className="journal-card min-w-0 rounded-xl px-2.5 py-1.5">
                                    <p className="text-[9.5px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">
                                        {label}
                                    </p>
                                    <p
                                        data-test={`month-${test}`}
                                        title={money(amount)}
                                        className="truncate font-mono text-sm font-bold tabular-nums"
                                    >
                                        {money(amount)}
                                    </p>
                                </div>
                            ))}
                        </div>
                        <section data-test="due-card" className={`${CARD} flex flex-col lg:min-h-0 lg:flex-1`}>
                            <h3 className={HEADING}>Due in {MONTHS_LONG[Number(month.slice(5)) - 1]}</h3>
                            {summary.due.length === 0 && nothing('No recurring payment in this month.')}
                            <ul className={LIST}>
                                {summary.due.map((item) => (
                                    <li key={`${item.recurringId} ${item.due}`} data-test="due-row" className={ROW}>
                                        <div className="min-w-0 flex-1">
                                            <p className={NAME}>{item.name}</p>
                                            <p className={DETAIL}>{item.due}</p>
                                        </div>
                                        <span className="flex shrink-0 items-center gap-1">
                                            <span className={AMOUNT}>
                                                {item.kind === 'income' && '+'}
                                                {money(item.amount)}
                                            </span>
                                            {item.paid ? (
                                                <span className="stamp-paid">PAID ✓</span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    aria-label={`Mark Paid: ${item.name} of ${item.due}`}
                                                    className="cursor-pointer rounded-lg bg-[var(--accent-btn)] px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-white"
                                                    onClick={() => onPay(item)}
                                                >
                                                    Mark Paid
                                                </button>
                                            )}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    </>
                )}
            </>
        ),
        right: !waiting && (
            <section data-test="year-card" className={CARD}>
                <h3 className={HEADING}>Year {year.year}</h3>
                {/* Large amounts scroll inside the card instead of being broken in the middle. */}
                <div tabIndex={0} role="region" aria-label={`Months of ${year.year}`} className="overflow-x-auto">
                    <table className="w-full text-right text-xs whitespace-nowrap [&_td]:py-1 sm:[&_td+td]:pl-3 sm:[&_th+th]:pl-3 [&_td+td]:pl-2 [&_th+th]:pl-2">
                        <thead className="text-[10px] tracking-wide uppercase text-[var(--ink-muted)]">
                            <tr>
                                <th className="text-left">Month</th>
                                <th>Received</th>
                                <th>Spent</th>
                                <th>Left over</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--paper-border)] font-mono tabular-nums">
                            {year.months.map((row, index) => (
                                <tr
                                    key={row.month}
                                    data-test="year-row"
                                    className={row.month === month ? 'bg-[var(--accent-soft)] font-bold' : ''}
                                >
                                    <td className="text-left font-sans font-semibold">{MONTHS_SHORT[index]}</td>
                                    <td>{money(row.income)}</td>
                                    <td>{money(row.expense)}</td>
                                    <td>{money(row.net)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
        ),
    };
}

/**
 * Builds the Recurring page: what goes out on the left and what comes in on the right.
 * @param props - The book, icons, what to show while it loads, and what to do.
 * @returns The left and the right page.
 */
export function recurringPages({
    data,
    meta,
    waiting,
    onEdit,
    onSave,
}: {
    data: BookData;
    meta: WorkspaceMeta;
    waiting: ReactNode;
    onEdit: (rule: Recurring) => void;
    onSave: SaveChange;
}) {
    const { today, recurring } = data;
    const money = (cents: number) => formatMoney(cents, data.settings.currency);
    const year = yearSummary(data, today.slice(0, 4));

    const list = (kind: Recurring['kind'], title: string, empty: string) => {
        const rules = recurring.filter((rule) => rule.kind === kind);

        return (
            <section data-test={`recurring-${kind}`} className={`${CARD} flex flex-col lg:min-h-0`}>
                <h3 className={HEADING}>{title}</h3>
                {rules.length === 0 && nothing(empty)}
                <ul className={LIST}>
                    {rules.map((rule) => (
                        <li key={rule.id} data-test="payment-row" className={ROW}>
                            <div className="min-w-0 flex-1 basis-40">
                                <p className={NAME}>
                                    {iconForCategory(rule.category, meta)} {rule.name}
                                </p>
                                <p className="font-mono text-[10.5px] text-[var(--ink-muted)]">
                                    {displayLabel(rule.every)} from{' '}
                                    <span className="whitespace-nowrap">{rule.start}</span>
                                    {rule.end && ' until '}
                                    <span className="whitespace-nowrap">{rule.end}</span>
                                </p>
                            </div>
                            <span className="flex shrink-0 items-center gap-1">
                                <span className={AMOUNT}>{money(rule.amount)}</span>
                                {rule.start <= today && (!rule.end || rule.end > today) && (
                                    <button
                                        type="button"
                                        data-test="stop"
                                        aria-label={`Stop ${rule.name}`}
                                        title="No more payments after today"
                                        className="cursor-pointer rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2 py-0.5 text-[11px] font-semibold"
                                        onClick={() =>
                                            void onSave(`stop ${rule.id}`, () =>
                                                api(`/recurring/${rule.id}`, 'PATCH', { end: today }),
                                            )
                                        }
                                    >
                                        Stop
                                    </button>
                                )}
                                <RowButtons
                                    name={rule.name}
                                    onEdit={() => onEdit(rule)}
                                    onDelete={() =>
                                        void onSave(`delete ${rule.id}`, () => api(`/recurring/${rule.id}`, 'DELETE'))
                                    }
                                />
                            </span>
                        </li>
                    ))}
                </ul>
            </section>
        );
    };

    return {
        left: waiting ?? (
            <>
                <p data-test="recurring-cost" className="mb-2 shrink-0 text-xs">
                    Recurring payments cost <b className="whitespace-nowrap">{money(year.recurringPerYear)}</b> in{' '}
                    {year.year}, <b className="whitespace-nowrap">{money(year.recurringPerMonth)}</b> a month on
                    average.
                </p>
                {list('expense', 'Going out', 'No recurring expenses yet.')}
            </>
        ),
        right: !waiting && list('income', 'Coming in', 'No recurring income yet.'),
    };
}

/**
 * Adds an account, or changes one.
 * @param props - The account to change, if any, and what to do.
 * @returns The form.
 */
function AccountForm({ editing, onSave, onClose }: { editing?: Account; onSave: SaveChange; onClose: () => void }) {
    const { isLocked, save } = useLock('account', onSave);

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = event.currentTarget;
        const { name, type, opening } = Object.fromEntries(new FormData(form)) as Record<string, string>;

        const isSaved = await save(async () => {
            const cents = parseAmount(opening);
            if (cents === undefined) throw new Error('Enter an amount such as 250 or 250.50');
            const account = { name, type, opening: cents };
            await (editing ? api(`/accounts/${editing.id}`, 'PATCH', account) : api('/accounts', 'POST', account));
        });
        if (!isSaved) return;
        form.reset();
        onClose();
    };

    return (
        <form data-test="account-form" className={CARD} onSubmit={(event) => void submit(event)}>
            <h3 className={HEADING}>{editing ? 'Edit account' : 'New account'}</h3>
            <fieldset disabled={isLocked} className="grid min-w-0 grid-cols-2 gap-2 text-[11px] font-semibold">
                <label className="col-span-2 flex flex-col gap-1">
                    Name
                    <input
                        name="name"
                        required
                        autoFocus={editing !== undefined}
                        placeholder="e.g. Salary account"
                        defaultValue={editing?.name}
                        className={INPUT}
                    />
                </label>
                <label className="flex min-w-0 flex-col gap-1">
                    Type
                    <select name="type" defaultValue={editing?.type ?? 'bank'} className={INPUT}>
                        {ACCOUNT_TYPES.map((type) => (
                            <option key={type} value={type}>
                                {displayLabel(type)}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="flex min-w-0 flex-col gap-1">
                    Opening balance
                    <input
                        name="opening"
                        inputMode="decimal"
                        required
                        defaultValue={((editing?.opening ?? 0) / 100).toFixed(2)}
                        className={INPUT}
                    />
                </label>
                <div className="col-span-2 flex justify-end gap-1.5">
                    {editing && (
                        <button type="button" data-test="cancel" className={QUIET_BUTTON} onClick={onClose}>
                            Cancel
                        </button>
                    )}
                    <button type="submit" data-test="save" className={BUTTON}>
                        {editing ? 'Save account' : '+ Account'}
                    </button>
                </div>
            </fieldset>
        </form>
    );
}

/**
 * Builds the Accounts page: a form on the left and the accounts on the right.
 * @param props - The book, icons, the account being changed, what to show while it loads, and what to do.
 * @returns The left and the right page.
 */
export function accountPages({
    data,
    meta,
    editing,
    waiting,
    onEdit,
    onSave,
}: {
    data: BookData;
    meta: WorkspaceMeta;
    editing?: AccountWithBalance;
    waiting: ReactNode;
    onEdit: (account?: AccountWithBalance) => void;
    onSave: SaveChange;
}) {
    const { accounts } = data;
    const money = (cents: number) => formatMoney(cents, data.settings.currency);

    return {
        left: (
            <AccountForm
                key={editing?.id ?? 'new'}
                editing={editing}
                onSave={onSave}
                onClose={() => onEdit(undefined)}
            />
        ),
        right: (
            <section data-test="accounts-card" className={`${CARD} flex flex-col lg:min-h-0`}>
                <div className="flex items-baseline justify-between gap-2">
                    <h3 className={HEADING}>Your accounts</h3>
                    {!waiting && (
                        <span data-test="accounts-total" className={AMOUNT}>
                            {money(accounts.reduce((sum, { balance }) => sum + balance, 0))}
                        </span>
                    )}
                </div>
                {waiting ?? (accounts.length === 0 && nothing('Add an account to start recording money.'))}
                <ul className={LIST}>
                    {accounts.map((account) => (
                        <li key={account.id} data-test="account-row" className={ROW}>
                            <div className="min-w-0 flex-1 basis-32">
                                <p className={NAME}>
                                    {iconForAccount(account, meta)} {account.name}
                                </p>
                                <p className={DETAIL}>{displayLabel(account.type)}</p>
                            </div>
                            <span className="flex shrink-0 items-center gap-1">
                                <span data-test="balance" className={AMOUNT}>
                                    {money(account.balance)}
                                </span>
                                <RowButtons
                                    name={account.name}
                                    onEdit={() => onEdit(account)}
                                    onDelete={() =>
                                        void onSave(`delete ${account.id}`, () =>
                                            api(`/accounts/${account.id}`, 'DELETE'),
                                        )
                                    }
                                />
                            </span>
                        </li>
                    ))}
                </ul>
            </section>
        ),
    };
}
