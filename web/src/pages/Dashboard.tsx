import { useState } from 'react';
import { addDays, localDate } from '../../../shared/dates';
import type { Account, Category, Transaction } from '../../../shared/schemas';
import { ACCOUNT_ICONS, categoryIcon, Card, Empty, Field, Money, Page, QUIET, ROW, ROW_NAME, titleCase } from '../ui';
import { useData } from '../useData';

type WithBalance = Account & { balance: number };
type RangeKey = 'all' | 'month' | '3m' | 'year' | 'custom';

const RANGES: { id: RangeKey; label: string }[] = [
    { id: 'all', label: 'All time' },
    { id: 'month', label: 'This month' },
    { id: '3m', label: '3 months' },
    { id: 'year', label: 'This year' },
    { id: 'custom', label: 'Custom' },
];

/**
 * Sums expenses by category in descending order of amount.
 * @param list - Transactions to aggregate.
 * @returns Category totals from largest to smallest.
 */
function spendingByCategory(list: Transaction[]) {
    const totals = new Map<Category, number>();
    for (const item of list) {
        if (item.kind !== 'expense') continue;
        totals.set(item.category, (totals.get(item.category) ?? 0) + item.amount);
    }
    return [...totals.entries()]
        .map(([category, amount]) => ({ category, amount }))
        .sort((a, b) => b.amount - a.amount);
}

/**
 * Aggregates monthly expenses across the three most recent months with activity.
 * @param list - Transactions to aggregate.
 * @returns Chronological monthly expense totals.
 */
function monthlyTrend(list: Transaction[]) {
    const totals = new Map<string, number>();
    for (const item of list) {
        if (item.kind !== 'expense') continue;
        const month = item.date.slice(0, 7);
        totals.set(month, (totals.get(month) ?? 0) + item.amount);
    }
    return [...totals.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .slice(-3)
        .map(([month, amount]) => ({ month, amount }));
}

/**
 * Checks whether a transaction date falls inside the active date range.
 * @param date - Transaction ISO date.
 * @param range - Selected range preset or custom.
 * @param today - Today's ISO date.
 * @param from - Custom range start date.
 * @param to - Custom range end date.
 * @returns Whether the transaction should be included.
 */
function inDateRange(date: string, range: RangeKey, today: string, from: string, to: string) {
    if (range === 'month') return date.startsWith(today.slice(0, 7));
    if (range === '3m') return date >= addDays(today, -90) && date <= today;
    if (range === 'year') return date.startsWith(today.slice(0, 4));
    if (range === 'custom') return (!from || date >= from) && (!to || date <= to);
    return true;
}

/**
 * @returns Multi-account spending and net-worth overview with date range filters, monthly trend, and top expenses.
 */
export function Dashboard() {
    const today = localDate(new Date());
    const [selected, setSelected] = useState('all');
    const [range, setRange] = useState<RangeKey>('all');
    const [customFrom, setCustomFrom] = useState(() => addDays(today, -30));
    const [customTo, setCustomTo] = useState(today);
    const accounts = useData<WithBalance[]>('/accounts');
    const transactions = useData<Transaction[]>('/transactions');
    const accountList = accounts.data ?? [];
    const txList = transactions.data ?? [];
    const filteredAccounts = selected === 'all' ? accountList : accountList.filter((item) => item.id === selected);
    const accountTx =
        selected === 'all'
            ? txList
            : txList.filter((item) => item.accountId === selected || item.toAccountId === selected);
    const filteredTx = accountTx.filter((item) => inDateRange(item.date, range, today, customFrom, customTo));
    const netWorth = filteredAccounts.reduce((sum, account) => sum + account.balance, 0);
    const totalIncome = filteredTx.filter((item) => item.kind === 'income').reduce((sum, item) => sum + item.amount, 0);
    const totalExpense = filteredTx
        .filter((item) => item.kind === 'expense')
        .reduce((sum, item) => sum + item.amount, 0);
    const byCategory = spendingByCategory(filteredTx);
    const trend = monthlyTrend(accountTx);
    const maxTrend = Math.max(1, ...trend.map((item) => item.amount));
    const topExpenses = filteredTx
        .filter((item) => item.kind === 'expense')
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 3);
    const ready = accounts.data && transactions.data;
    const totals = ready
        ? [
              ['net-worth', 'Net worth', netWorth],
              ['total-income', 'Total received', totalIncome],
              ['total-expense', 'Total spent', totalExpense],
              ['net-flow', 'Net cash flow', totalIncome - totalExpense],
          ]
        : [];

    return (
        <Page title="Dashboard" error={accounts.error || transactions.error}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                {accountList.length > 0 && (
                    <div data-test="account-filters" className="flex flex-wrap gap-1.5">
                        <button
                            type="button"
                            className={`${QUIET} px-2.5 py-1 text-xs font-semibold aria-pressed:border-[var(--accent)] aria-pressed:bg-[var(--accent)] aria-pressed:text-white`}
                            aria-pressed={selected === 'all'}
                            onClick={() => setSelected('all')}
                        >
                            All accounts
                        </button>
                        {accountList.map((account) => (
                            <button
                                key={account.id}
                                type="button"
                                className={`${QUIET} px-2.5 py-1 text-xs font-semibold aria-pressed:border-[var(--accent)] aria-pressed:bg-[var(--accent)] aria-pressed:text-white`}
                                aria-pressed={selected === account.id}
                                onClick={() => setSelected(account.id)}
                            >
                                {account.name}
                            </button>
                        ))}
                    </div>
                )}
                <div data-test="range-filters" className="flex flex-wrap gap-1">
                    {RANGES.map(({ id, label }) => (
                        <button
                            key={id}
                            type="button"
                            data-test={`range-${id}`}
                            className={`${QUIET} px-2.5 py-1 text-xs font-semibold aria-pressed:border-[var(--accent)] aria-pressed:bg-[var(--accent)] aria-pressed:text-white`}
                            aria-pressed={range === id}
                            onClick={() => setRange(id)}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </div>
            {range === 'custom' && (
                <div
                    data-test="custom-range"
                    className="journal-card mb-4 grid gap-3 rounded-xl p-3 sm:grid-cols-2 lg:max-w-lg"
                >
                    <Field label="From Date">
                        <input
                            type="date"
                            data-test="range-from"
                            value={customFrom}
                            onChange={(event) => setCustomFrom(event.target.value)}
                        />
                    </Field>
                    <Field label="To Date">
                        <input
                            type="date"
                            data-test="range-to"
                            value={customTo}
                            onChange={(event) => setCustomTo(event.target.value)}
                        />
                    </Field>
                </div>
            )}
            <div className="mb-1 flex flex-wrap gap-x-3">
                {totals.map(([test, heading, value]) => (
                    <div key={test} className="grid min-w-fit grow basis-2/5 sm:basis-1/5">
                        <Card title={heading as string} test={test as string}>
                            <p className="font-mono text-base font-bold">
                                <Money value={value as number} />
                            </p>
                        </Card>
                    </div>
                ))}
            </div>
            <div className="grid items-start gap-5 xl:grid-cols-2">
                <div className="min-w-0">
                    <Card title="Accounts overview" test="dashboard-accounts">
                        {accounts.data && !filteredAccounts.length && <Empty>No accounts yet.</Empty>}
                        <ul>
                            {filteredAccounts.map((account) => {
                                const Icon = ACCOUNT_ICONS[account.type];
                                return (
                                    <li key={account.id} data-test="dashboard-account" className={ROW}>
                                        <Icon aria-label={titleCase(account.type)} className="size-4 shrink-0" />
                                        <span className={ROW_NAME}>
                                            {account.name}
                                            <span className="block text-xs text-[var(--ink-muted)]">
                                                {titleCase(account.type)}
                                            </span>
                                        </span>
                                        <span className="shrink-0 font-mono text-sm font-semibold">
                                            <Money value={account.balance} />
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    </Card>
                    <Card title="Monthly spending trend" test="dashboard-trend">
                        {transactions.data && !trend.length && <Empty>No monthly spending yet.</Empty>}
                        <ul className="space-y-2">
                            {trend.map(({ month, amount }) => (
                                <li key={month} className="flex items-center gap-2 text-xs">
                                    <span className="w-16 shrink-0 font-mono text-[var(--ink-muted)]">{month}</span>
                                    <span
                                        aria-hidden
                                        className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--paper-left)]"
                                    >
                                        <span
                                            className="bar block h-full rounded-full"
                                            style={{ width: `${Math.round((amount / maxTrend) * 100)}%` }}
                                        />
                                    </span>
                                    <span className="shrink-0 font-mono font-semibold">
                                        <Money value={amount} />
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </Card>
                </div>
                <div className="min-w-0">
                    <Card title="Overall spending by category" test="dashboard-categories">
                        {transactions.data && !byCategory.length && <Empty>No spending recorded yet.</Empty>}
                        <ul>
                            {byCategory.map(({ category, amount }) => {
                                const Icon = categoryIcon(category);
                                const share = Math.round((amount / totalExpense) * 100);
                                return (
                                    <li key={category} className="py-1 text-sm">
                                        <span className="flex items-center gap-2">
                                            <Icon aria-hidden className="size-4 shrink-0" />
                                            <span className="mr-auto">{titleCase(category)}</span>
                                            <span className="font-mono text-xs text-[var(--ink-muted)]">{share}%</span>
                                            <span className="font-mono font-semibold">
                                                <Money value={amount} />
                                            </span>
                                        </span>
                                        <span
                                            aria-hidden
                                            className="bar mt-1 block h-1.5 rounded"
                                            style={{ width: `${(amount / totalExpense) * 100}%` }}
                                        />
                                    </li>
                                );
                            })}
                        </ul>
                    </Card>
                    <Card title="Top expenses in range" test="dashboard-top-expenses">
                        {transactions.data && !topExpenses.length && <Empty>No expenses in this range.</Empty>}
                        <ul>
                            {topExpenses.map((item) => (
                                <li key={item.id} className={ROW}>
                                    <span className={ROW_NAME}>
                                        {item.note || titleCase(item.category)}{' '}
                                        <span className="font-mono text-xs whitespace-nowrap text-[var(--ink-muted)]">
                                            {item.date}
                                        </span>
                                    </span>
                                    <span className="shrink-0 font-mono text-sm font-semibold text-[var(--negative)]">
                                        -<Money value={item.amount} />
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </Card>
                </div>
            </div>
        </Page>
    );
}
