import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import type { MonthSummary, YearSummary } from '../../../shared/budget';
import { localDate } from '../../../shared/dates';
import { ACCOUNT_TYPES, EVERY, KINDS, type Account, type Recurring, type Transaction } from '../../../shared/schemas';
import { api } from '../api';
import {
    ACCOUNT_ICONS,
    Action,
    CategoryField,
    categoryIcon,
    Card,
    EditButton,
    Empty,
    Field,
    Form,
    formatPlainAmount,
    Money,
    Page,
    QUIET,
    QUIET_COMPACT,
    ROW,
    ROW_NAME,
    readAmount,
    Remove,
    resolveCategory,
    titleCase,
} from '../ui';
import { useData } from '../useData';
import { payDue } from './pay';

type WithBalance = Account & { balance: number };

const TABS = [
    { to: '/money', label: 'Overview' },
    { to: '/money/transactions', label: 'Transactions' },
    { to: '/money/recurring', label: 'Recurring' },
    { to: '/money/accounts', label: 'Accounts' },
];

/**
 * @returns The money section and its tabs.
 */
export function MoneyPages() {
    return (
        <>
            <nav aria-label="Money" className="mb-4 flex flex-wrap gap-1">
                {TABS.map(({ to, label }) => (
                    <NavLink
                        key={to}
                        to={to}
                        end
                        data-test={`tab-${label.toLowerCase()}`}
                        className="rounded-lg px-3 py-1.5 text-sm aria-[current=page]:bg-stone-800 aria-[current=page]:text-white dark:aria-[current=page]:bg-stone-200 dark:aria-[current=page]:text-stone-900"
                    >
                        {label}
                    </NavLink>
                ))}
            </nav>
            <Routes>
                <Route index element={<Overview />} />
                <Route path="transactions" element={<Transactions />} />
                <Route path="recurring" element={<RecurringPayments />} />
                <Route path="accounts" element={<Accounts />} />
                <Route path="*" element={<Navigate to="/money" replace />} />
            </Routes>
        </>
    );
}

/**
 * @param props - The chosen month and what to do when it changes.
 * @returns A month picker.
 */
function MonthPicker({ month, onChange }: { month: string; onChange: (value: string) => void }) {
    // Firefox and Safari on a computer show a text box, so what is typed is kept until it is a whole month.
    const [typed, setTyped] = useState(month);

    return (
        <div className="mb-4 max-w-48">
            <Field label="Month">
                <input
                    type="month"
                    data-test="month"
                    value={typed}
                    onChange={(event) => {
                        // An emptied box means this month. It is left empty, so another can be typed.
                        const value = event.target.value || localDate(new Date()).slice(0, 7);

                        setTyped(event.target.value);
                        if (/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) onChange(value);
                    }}
                    onBlur={() => setTyped(month)}
                />
            </Field>
        </div>
    );
}

/**
 * @returns The month and year at a glance.
 */
function Overview() {
    const [month, setMonth] = useState(localDate(new Date()).slice(0, 7));
    const summary = useData<MonthSummary>(`/summary/month?month=${month}`);
    const year = useData<YearSummary>(`/summary/year?year=${month.slice(0, 4)}`);
    const data = summary.data;
    const totals = data
        ? [
              ['income', 'Received', data.income],
              ['expense', 'Spent', data.expense],
              ['net', 'Left over', data.net],
              ['to-pay', 'Still to pay', data.stillToPay],
          ]
        : [];

    return (
        <Page title="Money" error={summary.error || year.error}>
            <MonthPicker month={month} onChange={setMonth} />
            <div className="flex flex-wrap gap-x-4">
                {totals.map(([test, label, value]) => (
                    // Two to a row, four when wide. An amount longer than its share takes more of the row.
                    <div key={test} className="grid min-w-fit grow basis-2/5 sm:basis-1/5">
                        <Card title={label as string} test={test as string}>
                            <p className="text-lg font-semibold">
                                <Money value={value as number} />
                            </p>
                        </Card>
                    </div>
                ))}
            </div>
            <div className="grid items-start gap-6 xl:grid-cols-2">
                <div className="min-w-0">
                    <Card title="Spending by category" test="categories">
                        {data && !data.byCategory.length && <Empty>Nothing spent in this month.</Empty>}
                        <ul>
                            {data?.byCategory.map(({ category, amount }) => {
                                const Icon = categoryIcon(category);
                                return (
                                    <li key={category} className="py-1">
                                        <span className="flex items-center gap-2">
                                            <Icon aria-hidden className="size-4 shrink-0" />
                                            <span className="mr-auto">{titleCase(category)}</span>
                                            <Money value={amount} />
                                        </span>
                                        <span
                                            aria-hidden
                                            className="bar mt-1 block h-1.5 rounded bg-teal-600"
                                            style={{ width: `${(amount / data.expense) * 100}%` }}
                                        />
                                    </li>
                                );
                            })}
                        </ul>
                    </Card>
                    <Card title="Due this month" test="due">
                        {data && !data.due.length && <Empty>No recurring payment in this month.</Empty>}
                        <ul>
                            {data?.due.map((item) => (
                                <li key={`${item.recurringId} ${item.due}`} className={ROW}>
                                    <span className={ROW_NAME}>
                                        {item.name} <span className="text-sm whitespace-nowrap">{item.due}</span>
                                    </span>
                                    <Money value={item.amount} />
                                    {item.paid ? (
                                        <span className="shrink-0 text-sm text-teal-800 dark:text-teal-300">Paid</span>
                                    ) : (
                                        <Action
                                            className={`${QUIET} shrink-0`}
                                            onClick={() => summary.run(() => payDue(item)).then(year.reload)}
                                        >
                                            Mark paid
                                        </Action>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </Card>
                </div>
                <div className="min-w-0">
                    <Card title={`Year ${month.slice(0, 4)}`} test="year">
                        {year.data && (
                            <p className="mb-2 text-sm" data-test="recurring-cost">
                                Recurring payments come to <Money value={year.data.recurringPerYear} /> in{' '}
                                {year.data.year}, <Money value={year.data.recurringPerMonth} /> a month on average.
                            </p>
                        )}
                        {/* Large amounts scroll inside the card instead of being broken in the middle. */}
                        <div className="overflow-x-auto">
                            <table className="w-full text-right text-sm whitespace-nowrap [&_td+td]:pl-3 [&_th+th]:pl-3">
                                <thead>
                                    <tr>
                                        <th className="text-left">Month</th>
                                        <th>Received</th>
                                        <th>Spent</th>
                                        <th>Left over</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {year.data?.months.map((row) => (
                                        <tr key={row.month}>
                                            <td className="text-left">{row.month}</td>
                                            <td>
                                                <Money value={row.income} />
                                            </td>
                                            <td>
                                                <Money value={row.expense} />
                                            </td>
                                            <td>
                                                <Money value={row.net} />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </div>
            </div>
        </Page>
    );
}

/**
 * @param props - Accounts to choose from once loaded, field name, label and optional initial account id.
 * @returns An account list.
 */
function AccountSelect({
    accounts,
    name,
    label,
    defaultValue,
}: {
    accounts?: WithBalance[];
    name: string;
    label: string;
    defaultValue?: string;
}) {
    return (
        <Field label={label}>
            <select name={name} required defaultValue={defaultValue}>
                {accounts?.length === 0 && <option value="">Add an account first</option>}
                {accounts?.map((account) => (
                    <option key={account.id} value={account.id}>
                        {account.name}
                    </option>
                ))}
            </select>
        </Field>
    );
}

/**
 * @returns Purchases, income and transfers of a month.
 */
function Transactions() {
    const today = localDate(new Date());
    const [month, setMonth] = useState(today.slice(0, 7));
    const [kind, setKind] = useState<Transaction['kind']>('expense');
    const [filterKind, setFilterKind] = useState<'all' | Transaction['kind']>('all');
    const [filterCategory, setFilterCategory] = useState('all');
    const [editing, setEditing] = useState<Transaction>();
    const amountInput = useRef<HTMLInputElement>(null);
    const { data, error, run } = useData<Transaction[]>('/transactions');
    const accounts = useData<WithBalance[]>('/accounts');
    const inMonth = data?.filter((item) => item.date.startsWith(month));
    const byKind = filterKind === 'all' ? inMonth : inMonth?.filter((item) => item.kind === filterKind);
    const filterCategories = [...new Set(byKind?.map((item) => item.category) ?? [])];
    const shown = (
        filterCategory === 'all' ? byKind : byKind?.filter((item) => item.category === filterCategory)
    )?.sort((a, b) => b.date.localeCompare(a.date));
    const monthIncome = (inMonth ?? [])
        .filter((item) => item.kind === 'income')
        .reduce((sum, item) => sum + item.amount, 0);
    const monthExpense = (inMonth ?? [])
        .filter((item) => item.kind === 'expense')
        .reduce((sum, item) => sum + item.amount, 0);
    const extraCategories = data?.map((item) => item.category) ?? [];
    const names = new Map(accounts.data?.map((account) => [account.id, account.name]));

    /**
     * Opens a transaction in the editor and focuses its amount field.
     * @param item - The transaction to edit.
     */
    const edit = (item: Transaction) => {
        flushSync(() => {
            setEditing(item);
            setKind(item.kind);
        });
        amountInput.current!.scrollIntoView({ block: 'center' });
        amountInput.current!.focus();
    };

    const cancel = () => {
        setEditing(undefined);
        setKind('expense');
    };

    return (
        <Page title="Transactions" error={error || accounts.error}>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(340px,440px)_1fr]">
                <div className="min-w-0">
                    <Card title={editing ? 'Edit transaction' : 'New transaction'} test="new-transaction">
                        <div className="mb-3 max-w-48">
                            <Field label="Type">
                                <select
                                    data-test="kind"
                                    value={kind}
                                    onChange={(event) => setKind(event.target.value as Transaction['kind'])}
                                >
                                    {KINDS.map((value) => (
                                        <option key={value} value={value}>
                                            {titleCase(value)}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                        </div>
                        <Form
                            key={editing?.id ?? 'new'}
                            test="transaction-form"
                            action={editing ? 'Save changes' : 'Add transaction'}
                            onSave={async ({
                                date,
                                amount,
                                accountId,
                                toAccountId,
                                category,
                                customCategory,
                                note,
                            }) => {
                                const savedCategory = resolveCategory(category, customCategory);
                                const saved = await run(async () =>
                                    editing
                                        ? api(`/transactions/${editing.id}`, 'PATCH', {
                                              date,
                                              kind,
                                              amount: readAmount(amount),
                                              accountId,
                                              toAccountId: kind === 'transfer' ? toAccountId : null,
                                              category: savedCategory,
                                              note,
                                          })
                                        : api('/transactions', 'POST', {
                                              date,
                                              kind,
                                              amount: readAmount(amount),
                                              accountId,
                                              toAccountId,
                                              category: savedCategory,
                                              note,
                                          }),
                                );
                                if (saved && editing) cancel();
                                return saved;
                            }}
                        >
                            <Field label="Amount">
                                <input
                                    name="amount"
                                    inputMode="decimal"
                                    placeholder="0.00"
                                    required
                                    ref={amountInput}
                                    defaultValue={editing ? formatPlainAmount(editing.amount) : undefined}
                                />
                            </Field>
                            <Field label="Date">
                                <input name="date" type="date" required defaultValue={editing?.date ?? today} />
                            </Field>
                            <AccountSelect
                                accounts={accounts.data}
                                name="accountId"
                                label={kind === 'transfer' ? 'From Account' : 'Account'}
                                defaultValue={editing?.accountId}
                            />
                            {kind === 'transfer' && (
                                <AccountSelect
                                    accounts={accounts.data}
                                    name="toAccountId"
                                    label="To Account"
                                    defaultValue={editing?.toAccountId}
                                />
                            )}
                            <CategoryField defaultValue={editing?.category} extra={extraCategories} />
                            <Field label="Note">
                                <input name="note" defaultValue={editing?.note} />
                            </Field>
                        </Form>
                        {editing && (
                            <button type="button" className={`${QUIET} mt-3`} data-test="cancel" onClick={cancel}>
                                Cancel
                            </button>
                        )}
                    </Card>
                </div>
                <div className="min-w-0">
                    <div className="mb-3 flex flex-wrap items-end gap-3">
                        <MonthPicker
                            month={month}
                            onChange={(value) => {
                                setMonth(value);
                                setFilterCategory('all');
                            }}
                        />
                        <div className="mb-4 min-w-36 flex-1">
                            <Field label="Filter Type">
                                <select
                                    data-test="filter-kind"
                                    value={filterKind}
                                    onChange={(event) => {
                                        setFilterKind(event.target.value as 'all' | Transaction['kind']);
                                        setFilterCategory('all');
                                    }}
                                >
                                    <option value="all">All types</option>
                                    {KINDS.map((value) => (
                                        <option key={value} value={value}>
                                            {titleCase(value)}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                        </div>
                        <div className="mb-4 min-w-40 flex-1">
                            <Field label="Filter Category">
                                <select
                                    data-test="filter-category"
                                    value={filterCategory}
                                    onChange={(event) => setFilterCategory(event.target.value)}
                                >
                                    <option value="all">All categories</option>
                                    {filterCategories.map((value) => (
                                        <option key={value} value={value}>
                                            {titleCase(value)}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                        </div>
                        {(filterKind !== 'all' || filterCategory !== 'all') && (
                            <button
                                type="button"
                                data-test="filter-reset"
                                className={`${QUIET} mb-4`}
                                onClick={() => {
                                    setFilterKind('all');
                                    setFilterCategory('all');
                                }}
                            >
                                Reset
                            </button>
                        )}
                    </div>
                    {inMonth && (
                        <div
                            data-test="month-snapshot"
                            className="journal-card mb-4 grid grid-cols-3 gap-2 rounded-xl p-2.5 text-center text-xs"
                        >
                            <div>
                                <span className="block text-[var(--ink-muted)]">Received</span>
                                <span className="font-mono font-bold text-[var(--positive)]">
                                    +<Money value={monthIncome} />
                                </span>
                            </div>
                            <div className="border-x border-[var(--paper-border)]">
                                <span className="block text-[var(--ink-muted)]">Spent</span>
                                <span className="font-mono font-bold text-[var(--negative)]">
                                    -<Money value={monthExpense} />
                                </span>
                            </div>
                            <div>
                                <span className="block text-[var(--ink-muted)]">Net</span>
                                <span className="font-mono font-bold">
                                    <Money value={monthIncome - monthExpense} />
                                </span>
                            </div>
                        </div>
                    )}
                    <Card title="Transactions" test="transactions">
                        {shown && !shown.length && <Empty>No transactions in this month.</Empty>}
                        <ul>
                            {shown?.map((item) => {
                                const Icon = categoryIcon(item.category);
                                const label = item.note || titleCase(item.category);
                                return (
                                    <li key={item.id} data-test="transaction" className={ROW}>
                                        <Icon aria-label={titleCase(item.category)} className="size-4 shrink-0" />
                                        <span className={ROW_NAME}>
                                            {label}
                                            <span className="block text-xs">
                                                <span className="whitespace-nowrap">{item.date}</span>
                                                {accounts.data && ` - ${names.get(item.accountId)}`}
                                                {accounts.data &&
                                                    item.toAccountId &&
                                                    ` to ${names.get(item.toAccountId)}`}
                                            </span>
                                        </span>
                                        <span
                                            data-test="amount"
                                            className={`shrink-0 ${item.kind === 'income' ? 'font-semibold' : ''}`}
                                        >
                                            {{ income: '+', expense: '-', transfer: '' }[item.kind]}
                                            <Money value={item.amount} />
                                        </span>
                                        <EditButton label={label} onClick={() => edit(item)} />
                                        <Remove
                                            label={label}
                                            onClick={() => run(() => api(`/transactions/${item.id}`, 'DELETE'))}
                                        />
                                    </li>
                                );
                            })}
                        </ul>
                    </Card>
                </div>
            </div>
        </Page>
    );
}

/**
 * @returns Payments that come round every week, month or year.
 */
function RecurringPayments() {
    const today = localDate(new Date());
    const [editing, setEditing] = useState<Recurring>();
    const nameInput = useRef<HTMLInputElement>(null);
    const { data, error, run } = useData<Recurring[]>('/recurring');
    const extraCategories = data?.map((item) => item.category) ?? [];
    const accounts = useData<WithBalance[]>('/accounts');

    /**
     * Opens a recurring payment in the editor and focuses its name field.
     * @param item - The payment to edit.
     */
    const edit = (item: Recurring) => {
        flushSync(() => setEditing(item));
        nameInput.current!.scrollIntoView({ block: 'center' });
        nameInput.current!.focus();
    };

    return (
        <Page title="Recurring" error={error || accounts.error}>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(340px,440px)_1fr]">
                <div className="min-w-0">
                    <Card title={editing ? 'Edit recurring payment' : 'New recurring payment'} test="new-recurring">
                        <Form
                            key={editing?.id ?? 'new'}
                            test="recurring-form"
                            action={editing ? 'Save changes' : 'Add payment'}
                            onSave={async ({
                                name,
                                kind,
                                amount,
                                accountId,
                                category,
                                customCategory,
                                every,
                                start,
                                end,
                            }) => {
                                const savedCategory = resolveCategory(category, customCategory);
                                const saved = await run(async () =>
                                    editing
                                        ? api(`/recurring/${editing.id}`, 'PATCH', {
                                              name,
                                              kind,
                                              amount: readAmount(amount),
                                              accountId,
                                              category: savedCategory,
                                              every,
                                              start,
                                              end: end || null,
                                          })
                                        : api('/recurring', 'POST', {
                                              name,
                                              kind,
                                              amount: readAmount(amount),
                                              accountId,
                                              category: savedCategory,
                                              every,
                                              start,
                                              end: end || undefined,
                                          }),
                                );
                                if (saved && editing) setEditing(undefined);
                                return saved;
                            }}
                        >
                            <Field label="Name">
                                <input name="name" required ref={nameInput} defaultValue={editing?.name} />
                            </Field>
                            <Field label="Type">
                                <select name="kind" defaultValue={editing?.kind}>
                                    <option value="expense">Expense</option>
                                    <option value="income">Income</option>
                                </select>
                            </Field>
                            <Field label="Amount">
                                <input
                                    name="amount"
                                    inputMode="decimal"
                                    placeholder="0.00"
                                    required
                                    defaultValue={editing ? formatPlainAmount(editing.amount) : undefined}
                                />
                            </Field>
                            <AccountSelect
                                accounts={accounts.data}
                                name="accountId"
                                label="Account"
                                defaultValue={editing?.accountId}
                            />
                            <CategoryField defaultValue={editing?.category} extra={extraCategories} />
                            <Field label="Every">
                                <select name="every" defaultValue={editing?.every ?? 'monthly'}>
                                    {EVERY.map((value) => (
                                        <option key={value} value={value}>
                                            {titleCase(value)}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                            <Field label="First Date">
                                <input name="start" type="date" required defaultValue={editing?.start ?? today} />
                            </Field>
                            <Field label="Last Date">
                                <input name="end" type="date" defaultValue={editing?.end} />
                            </Field>
                        </Form>
                        {editing && (
                            <button
                                type="button"
                                className={`${QUIET} mt-3`}
                                data-test="cancel"
                                onClick={() => setEditing(undefined)}
                            >
                                Cancel
                            </button>
                        )}
                    </Card>
                </div>
                <div className="min-w-0">
                    <Card title="Payments" test="recurring">
                        {data && !data.length && <Empty>No recurring payments yet.</Empty>}
                        <ul>
                            {data?.map((item) => {
                                const Icon = categoryIcon(item.category);
                                return (
                                    <li key={item.id} data-test="payment" className={ROW}>
                                        <Icon aria-label={titleCase(item.category)} className="size-4 shrink-0" />
                                        <span className={ROW_NAME}>
                                            {item.name}
                                            <span className="block text-xs">
                                                {titleCase(item.every)} from{' '}
                                                <span className="whitespace-nowrap">{item.start}</span>
                                                {item.end && ' until '}
                                                <span className="whitespace-nowrap">{item.end}</span>
                                            </span>
                                        </span>
                                        <Money value={item.amount} />
                                        {item.start <= today && (!item.end || item.end > today) && (
                                            <Action
                                                className={`${QUIET_COMPACT} px-2`}
                                                onClick={() =>
                                                    run(() => api(`/recurring/${item.id}`, 'PATCH', { end: today }))
                                                }
                                            >
                                                Stop
                                            </Action>
                                        )}
                                        <EditButton label={item.name} onClick={() => edit(item)} />
                                        <Remove
                                            label={item.name}
                                            onClick={() => run(() => api(`/recurring/${item.id}`, 'DELETE'))}
                                        />
                                    </li>
                                );
                            })}
                        </ul>
                    </Card>
                </div>
            </div>
        </Page>
    );
}

/**
 * @returns Where the money is kept, with each balance.
 */
function Accounts() {
    const [editing, setEditing] = useState<WithBalance>();
    const nameInput = useRef<HTMLInputElement>(null);
    const { data, error, run } = useData<WithBalance[]>('/accounts');

    /**
     * Opens an account in the editor and focuses its name field.
     * @param account - The account to edit.
     */
    const edit = (account: WithBalance) => {
        flushSync(() => setEditing(account));
        nameInput.current!.scrollIntoView({ block: 'center' });
        nameInput.current!.focus();
    };

    return (
        <Page title="Accounts" error={error}>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(340px,440px)_1fr]">
                <div className="min-w-0">
                    <Card title={editing ? 'Edit account' : 'New account'} test="new-account">
                        <Form
                            key={editing?.id ?? 'new'}
                            test="account-form"
                            action={editing ? 'Save changes' : 'Add account'}
                            onSave={async ({ name, type, opening }) => {
                                const saved = await run(async () =>
                                    editing
                                        ? api(`/accounts/${editing.id}`, 'PATCH', {
                                              name,
                                              type,
                                              opening: readAmount(opening),
                                          })
                                        : api('/accounts', 'POST', { name, type, opening: readAmount(opening) }),
                                );
                                if (saved && editing) setEditing(undefined);
                                return saved;
                            }}
                        >
                            <Field label="Name">
                                <input name="name" required ref={nameInput} defaultValue={editing?.name} />
                            </Field>
                            <Field label="Type">
                                <select name="type" defaultValue={editing?.type}>
                                    {ACCOUNT_TYPES.map((value) => (
                                        <option key={value} value={value}>
                                            {titleCase(value)}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                            <Field label="Opening Balance">
                                <input
                                    name="opening"
                                    inputMode="decimal"
                                    required
                                    defaultValue={editing ? formatPlainAmount(editing.opening) : '0'}
                                />
                            </Field>
                        </Form>
                        {editing && (
                            <button
                                type="button"
                                className={`${QUIET} mt-3`}
                                data-test="cancel"
                                onClick={() => setEditing(undefined)}
                            >
                                Cancel
                            </button>
                        )}
                    </Card>
                </div>
                <div className="min-w-0">
                    <Card title="Your accounts" test="accounts">
                        {data && !data.length && <Empty>Add an account to start recording money.</Empty>}
                        <ul>
                            {data?.map((account) => {
                                const Icon = ACCOUNT_ICONS[account.type];
                                return (
                                    <li key={account.id} data-test="account" className={ROW}>
                                        <Icon aria-label={titleCase(account.type)} className="size-4 shrink-0" />
                                        <span className={ROW_NAME}>{account.name}</span>
                                        <span data-test="balance" className="shrink-0 font-semibold">
                                            <Money value={account.balance} />
                                        </span>
                                        <EditButton label={account.name} onClick={() => edit(account)} />
                                        <Remove
                                            label={account.name}
                                            onClick={() => run(() => api(`/accounts/${account.id}`, 'DELETE'))}
                                        />
                                    </li>
                                );
                            })}
                        </ul>
                    </Card>
                </div>
            </div>
        </Page>
    );
}
