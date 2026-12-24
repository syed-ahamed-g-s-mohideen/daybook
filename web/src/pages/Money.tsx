import { useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import type { MonthSummary, YearSummary } from '../../../shared/budget';
import { localDate } from '../../../shared/dates';
import { ACCOUNT_TYPES, EVERY, KINDS, type Account, type Recurring, type Transaction } from '../../../shared/schemas';
import { api } from '../api';
import {
    ACCOUNT_ICONS,
    CATEGORY_ICONS,
    CategoryOptions,
    Card,
    Empty,
    Field,
    Form,
    Money,
    Page,
    QUIET,
    readAmount,
    Remove,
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
            </Routes>
        </>
    );
}

/**
 * @param props - The chosen month and what to do when it changes.
 * @returns A month picker.
 */
function MonthPicker({ month, onChange }: { month: string; onChange: (value: string) => void }) {
    return (
        <div className="mb-4 max-w-48">
            <Field label="Month">
                <input
                    type="month"
                    data-test="month"
                    value={month}
                    onChange={(event) => onChange(event.target.value || localDate(new Date()).slice(0, 7))}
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
            <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-4">
                {totals.map(([test, label, value]) => (
                    <Card key={test} title={label as string} test={test as string}>
                        <p className="text-lg font-semibold">
                            <Money value={value as number} />
                        </p>
                    </Card>
                ))}
            </div>
            <Card title="Spending by category" test="categories">
                {!data?.byCategory.length && <Empty>Nothing spent in this month.</Empty>}
                <ul>
                    {data?.byCategory.map(({ category, amount }) => {
                        const Icon = CATEGORY_ICONS[category];
                        return (
                            <li key={category} className="py-1">
                                <span className="flex items-center gap-2">
                                    <Icon aria-hidden className="size-4" />
                                    <span className="mr-auto">{category}</span>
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
                {!data?.due.length && <Empty>No recurring payment in this month.</Empty>}
                <ul>
                    {data?.due.map((item) => (
                        <li key={`${item.recurringId} ${item.due}`} className="flex items-center gap-2 py-1">
                            <span className="mr-auto">
                                {item.name} <span className="text-sm">{item.due}</span>
                            </span>
                            <Money value={item.amount} />
                            {item.paid ? (
                                <span className="text-sm text-teal-800 dark:text-teal-300">Paid</span>
                            ) : (
                                <button
                                    type="button"
                                    className={QUIET}
                                    onClick={() => void summary.run(() => payDue(item)).then(year.load)}
                                >
                                    Mark paid
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            </Card>
            <Card title={`Year ${month.slice(0, 4)}`} test="year">
                <p className="mb-2 text-sm" data-test="recurring-cost">
                    Recurring payments cost <Money value={year.data?.recurringPerMonth ?? 0} /> a month on average,{' '}
                    <Money value={year.data?.recurringPerYear ?? 0} /> a year.
                </p>
                <table className="w-full text-right text-sm">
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
            </Card>
        </Page>
    );
}

/**
 * @param props - Accounts to choose from, field name and label.
 * @returns An account list.
 */
function AccountSelect({ accounts, name, label }: { accounts: WithBalance[]; name: string; label: string }) {
    return (
        <Field label={label}>
            <select name={name} required>
                {accounts.map((account) => (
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
    const { data = [], error, run } = useData<Transaction[]>('/transactions');
    const { data: accounts = [] } = useData<WithBalance[]>('/accounts');
    const shown = data.filter((item) => item.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));
    const names = new Map(accounts.map((account) => [account.id, account.name]));

    return (
        <Page title="Transactions" error={error}>
            <Card title="New transaction" test="new-transaction">
                <div className="mb-3 max-w-48">
                    <Field label="Type">
                        <select
                            data-test="kind"
                            value={kind}
                            onChange={(event) => setKind(event.target.value as Transaction['kind'])}
                        >
                            {KINDS.map((value) => (
                                <option key={value}>{value}</option>
                            ))}
                        </select>
                    </Field>
                </div>
                <Form
                    test="transaction-form"
                    action="Add transaction"
                    onSave={({ date, amount, accountId, toAccountId, category, note }) =>
                        run(async () =>
                            api('/transactions', 'POST', {
                                date,
                                kind,
                                amount: readAmount(amount),
                                accountId,
                                toAccountId,
                                category,
                                note,
                            }),
                        )
                    }
                >
                    <Field label="Amount">
                        <input name="amount" inputMode="decimal" required />
                    </Field>
                    <Field label="Date">
                        <input name="date" type="date" required defaultValue={today} />
                    </Field>
                    <AccountSelect accounts={accounts} name="accountId" label="Account" />
                    {kind === 'transfer' && <AccountSelect accounts={accounts} name="toAccountId" label="To account" />}
                    <Field label="Category">
                        <select name="category">
                            <CategoryOptions />
                        </select>
                    </Field>
                    <Field label="Note">
                        <input name="note" />
                    </Field>
                </Form>
            </Card>
            <MonthPicker month={month} onChange={setMonth} />
            <Card title="Transactions" test="transactions">
                {!shown.length && <Empty>No transactions in this month.</Empty>}
                <ul>
                    {shown.map((item) => {
                        const Icon = CATEGORY_ICONS[item.category];
                        return (
                            <li key={item.id} data-test="transaction" className="flex items-center gap-2 py-1">
                                <Icon aria-label={item.category} className="size-4 shrink-0" />
                                <span className="mr-auto">
                                    {item.note || item.category}
                                    <span className="block text-xs">
                                        {item.date} - {names.get(item.accountId)}
                                        {item.toAccountId && ` to ${names.get(item.toAccountId)}`}
                                    </span>
                                </span>
                                <span data-test="amount" className={item.kind === 'income' ? 'font-semibold' : ''}>
                                    {{ income: '+', expense: '-', transfer: '' }[item.kind]}
                                    <Money value={item.amount} />
                                </span>
                                <Remove
                                    label={item.note || item.category}
                                    onClick={() => void run(() => api(`/transactions/${item.id}`, 'DELETE'))}
                                />
                            </li>
                        );
                    })}
                </ul>
            </Card>
        </Page>
    );
}

/**
 * @returns Payments that come round every week, month or year.
 */
function RecurringPayments() {
    const today = localDate(new Date());
    const { data = [], error, run } = useData<Recurring[]>('/recurring');
    const { data: accounts = [] } = useData<WithBalance[]>('/accounts');

    return (
        <Page title="Recurring" error={error}>
            <Card title="New recurring payment" test="new-recurring">
                <Form
                    test="recurring-form"
                    action="Add payment"
                    onSave={({ name, kind, amount, accountId, category, every, start, end }) =>
                        run(async () =>
                            api('/recurring', 'POST', {
                                name,
                                kind,
                                amount: readAmount(amount),
                                accountId,
                                category,
                                every,
                                start,
                                end: end || undefined,
                            }),
                        )
                    }
                >
                    <Field label="Name">
                        <input name="name" required />
                    </Field>
                    <Field label="Type">
                        <select name="kind">
                            <option>expense</option>
                            <option>income</option>
                        </select>
                    </Field>
                    <Field label="Amount">
                        <input name="amount" inputMode="decimal" required />
                    </Field>
                    <AccountSelect accounts={accounts} name="accountId" label="Account" />
                    <Field label="Category">
                        <select name="category">
                            <CategoryOptions />
                        </select>
                    </Field>
                    <Field label="Every">
                        <select name="every" defaultValue="monthly">
                            {EVERY.map((value) => (
                                <option key={value}>{value}</option>
                            ))}
                        </select>
                    </Field>
                    <Field label="First date">
                        <input name="start" type="date" required defaultValue={today} />
                    </Field>
                    <Field label="Last date">
                        <input name="end" type="date" />
                    </Field>
                </Form>
            </Card>
            <Card title="Payments" test="recurring">
                {!data.length && <Empty>No recurring payments yet.</Empty>}
                <ul>
                    {data.map((item) => {
                        const Icon = CATEGORY_ICONS[item.category];
                        return (
                            <li key={item.id} data-test="payment" className="flex items-center gap-2 py-1">
                                <Icon aria-label={item.category} className="size-4 shrink-0" />
                                <span className="mr-auto">
                                    {item.name}
                                    <span className="block text-xs">
                                        {item.every} from {item.start}
                                        {item.end && ` until ${item.end}`}
                                    </span>
                                </span>
                                <Money value={item.amount} />
                                {!item.end && item.start <= today && (
                                    <button
                                        type="button"
                                        className={QUIET}
                                        onClick={() =>
                                            void run(() => api(`/recurring/${item.id}`, 'PATCH', { end: today }))
                                        }
                                    >
                                        Stop
                                    </button>
                                )}
                                <Remove
                                    label={item.name}
                                    onClick={() => void run(() => api(`/recurring/${item.id}`, 'DELETE'))}
                                />
                            </li>
                        );
                    })}
                </ul>
            </Card>
        </Page>
    );
}

/**
 * @returns Where the money is kept, with each balance.
 */
function Accounts() {
    const { data = [], error, run } = useData<WithBalance[]>('/accounts');

    return (
        <Page title="Accounts" error={error}>
            <Card title="New account" test="new-account">
                <Form
                    test="account-form"
                    action="Add account"
                    onSave={({ name, type, opening }) =>
                        run(async () => api('/accounts', 'POST', { name, type, opening: readAmount(opening) }))
                    }
                >
                    <Field label="Name">
                        <input name="name" required />
                    </Field>
                    <Field label="Type">
                        <select name="type">
                            {ACCOUNT_TYPES.map((value) => (
                                <option key={value}>{value}</option>
                            ))}
                        </select>
                    </Field>
                    <Field label="Opening balance">
                        <input name="opening" inputMode="decimal" required defaultValue="0" />
                    </Field>
                </Form>
            </Card>
            <Card title="Your accounts" test="accounts">
                {!data.length && <Empty>Add an account to start recording money.</Empty>}
                <ul>
                    {data.map((account) => {
                        const Icon = ACCOUNT_ICONS[account.type];
                        return (
                            <li key={account.id} data-test="account" className="flex items-center gap-2 py-1">
                                <Icon aria-label={account.type} className="size-4 shrink-0" />
                                <span className="mr-auto">{account.name}</span>
                                <span data-test="balance" className="font-semibold">
                                    <Money value={account.balance} />
                                </span>
                                <Remove
                                    label={account.name}
                                    onClick={() => void run(() => api(`/accounts/${account.id}`, 'DELETE'))}
                                />
                            </li>
                        );
                    })}
                </ul>
            </Card>
        </Page>
    );
}
