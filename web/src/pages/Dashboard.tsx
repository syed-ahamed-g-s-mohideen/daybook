import { useState } from 'react';
import type { Account, Category, Transaction } from '../../../shared/schemas';
import { ACCOUNT_ICONS, CATEGORY_ICONS, Card, Empty, Money, Page, QUIET, ROW, ROW_NAME, titleCase } from '../ui';
import { useData } from '../useData';

type WithBalance = Account & { balance: number };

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
 * @returns Multi-account spending and net-worth overview across all recorded time.
 */
export function Dashboard() {
    const [selected, setSelected] = useState('all');
    const accounts = useData<WithBalance[]>('/accounts');
    const transactions = useData<Transaction[]>('/transactions');
    const accountList = accounts.data ?? [];
    const txList = transactions.data ?? [];
    const filteredAccounts = selected === 'all' ? accountList : accountList.filter((item) => item.id === selected);
    const filteredTx =
        selected === 'all'
            ? txList
            : txList.filter((item) => item.accountId === selected || item.toAccountId === selected);
    const netWorth = filteredAccounts.reduce((sum, account) => sum + account.balance, 0);
    const totalIncome = filteredTx.filter((item) => item.kind === 'income').reduce((sum, item) => sum + item.amount, 0);
    const totalExpense = filteredTx
        .filter((item) => item.kind === 'expense')
        .reduce((sum, item) => sum + item.amount, 0);
    const byCategory = spendingByCategory(filteredTx);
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
            {accountList.length > 0 && (
                <div data-test="account-filters" className="mb-4 flex flex-wrap gap-2">
                    <button
                        type="button"
                        className={`${QUIET} aria-pressed:bg-teal-700 aria-pressed:text-white`}
                        aria-pressed={selected === 'all'}
                        onClick={() => setSelected('all')}
                    >
                        All accounts
                    </button>
                    {accountList.map((account) => (
                        <button
                            key={account.id}
                            type="button"
                            className={`${QUIET} aria-pressed:bg-teal-700 aria-pressed:text-white`}
                            aria-pressed={selected === account.id}
                            onClick={() => setSelected(account.id)}
                        >
                            {account.name}
                        </button>
                    ))}
                </div>
            )}
            <div className="flex flex-wrap gap-x-4">
                {totals.map(([test, heading, value]) => (
                    <div key={test} className="grid min-w-fit grow basis-2/5 sm:basis-1/5">
                        <Card title={heading as string} test={test as string}>
                            <p className="text-lg font-semibold">
                                <Money value={value as number} />
                            </p>
                        </Card>
                    </div>
                ))}
            </div>
            <div className="grid items-start gap-6 xl:grid-cols-2">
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
                                            <span className="block text-xs text-stone-600 dark:text-stone-400">
                                                {titleCase(account.type)}
                                            </span>
                                        </span>
                                        <span className="shrink-0 font-semibold">
                                            <Money value={account.balance} />
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    </Card>
                </div>
                <div className="min-w-0">
                    <Card title="Overall spending by category" test="dashboard-categories">
                        {transactions.data && !byCategory.length && <Empty>No spending recorded yet.</Empty>}
                        <ul>
                            {byCategory.map(({ category, amount }) => {
                                const Icon = CATEGORY_ICONS[category];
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
                                            style={{ width: `${(amount / totalExpense) * 100}%` }}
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
