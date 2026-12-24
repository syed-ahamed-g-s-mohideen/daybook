import { monthRange } from './dates';
import { occurrences } from './recurrence';
import type { Account, Category, Data, Recurring, Transaction } from './schemas';

/** One date a recurring payment falls on, and whether it has been paid. */
export type Due = {
    recurringId: string;
    name: string;
    kind: Recurring['kind'];
    amount: number;
    category: Category;
    accountId: string;
    due: string;
    paid: boolean;
};

const PER_YEAR = { weekly: 52, monthly: 12, yearly: 1 };

/**
 * @param account - Account to total.
 * @param transactions - Every purchase, income and transfer.
 * @returns What the account holds, in hundredths.
 */
export function balance(account: Account, transactions: Transaction[]) {
    return transactions.reduce((total, { kind, amount, accountId, toAccountId }) => {
        if (accountId === account.id) return total + (kind === 'income' ? amount : -amount);
        return toAccountId === account.id ? total + amount : total;
    }, account.opening);
}

/**
 * @param data - Everything the person has.
 * @param from - First date wanted.
 * @param to - Last date wanted.
 * @returns Each date a recurring payment falls on in the range, oldest first.
 */
export function dueBetween({ recurring, transactions }: Data, from: string, to: string): Due[] {
    const paid = new Set(transactions.map((item) => `${item.recurringId} ${item.due}`));

    return recurring
        .flatMap(({ id, name, kind, amount, category, accountId, every, start, end }) =>
            occurrences({ start, end, repeat: every }, from, to).map((due) => ({
                recurringId: id,
                name,
                kind,
                amount,
                category,
                accountId,
                due,
                paid: paid.has(`${id} ${due}`),
            })),
        )
        .sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name));
}

/**
 * @param items - Anything with an amount.
 * @returns Their sum.
 */
function sum(items: { amount: number }[]) {
    return items.reduce((total, item) => total + item.amount, 0);
}

/**
 * @param data - Everything the person has.
 * @param month - Month as YYYY-MM.
 * @returns What came in and went out, by category, and what is still to be paid.
 */
export function monthSummary(data: Data, month: string) {
    const { from, to } = monthRange(month);
    const inMonth = data.transactions.filter((item) => item.date >= from && item.date <= to);
    const spent = inMonth.filter((item) => item.kind === 'expense');
    const income = sum(inMonth.filter((item) => item.kind === 'income'));
    const expense = sum(spent);
    const due = dueBetween(data, from, to);
    const unpaid = due.filter((item) => !item.paid);
    const byCategory = [...new Set(spent.map((item) => item.category))]
        .map((category) => ({ category, amount: sum(spent.filter((item) => item.category === category)) }))
        .sort((a, b) => b.amount - a.amount);

    return {
        month,
        income,
        expense,
        net: income - expense,
        stillToPay: sum(unpaid.filter((item) => item.kind === 'expense')),
        stillToReceive: sum(unpaid.filter((item) => item.kind === 'income')),
        byCategory,
        due,
    };
}

/**
 * @param data - Everything the person has.
 * @param year - Full year.
 * @returns Each month of the year, the year's totals and what recurring payments cost.
 */
export function yearSummary(data: Data, year: string) {
    const months = Array.from({ length: 12 }, (_, index) => {
        const { month, income, expense, net, stillToPay } = monthSummary(
            data,
            `${year}-${String(index + 1).padStart(2, '0')}`,
        );
        return { month, income, expense, net, stillToPay };
    });
    const total = (key: 'income' | 'expense' | 'net' | 'stillToPay') =>
        months.reduce((value, item) => value + item[key], 0);
    const yearlyCost = data.recurring
        .filter((item) => item.kind === 'expense' && item.start <= `${year}-12-31`)
        .filter((item) => !item.end || item.end >= `${year}-01-01`)
        .reduce((value, item) => value + item.amount * PER_YEAR[item.every], 0);

    return {
        year,
        months,
        income: total('income'),
        expense: total('expense'),
        net: total('net'),
        stillToPay: total('stillToPay'),
        recurringPerYear: yearlyCost,
        recurringPerMonth: Math.round(yearlyCost / 12),
    };
}

export type MonthSummary = ReturnType<typeof monthSummary>;
export type YearSummary = ReturnType<typeof yearSummary>;
