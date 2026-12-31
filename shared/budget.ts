import { addDays, monthRange } from './dates';
import { occurrences } from './recurrence';
import type { Account, Category, Data, Recurring, Transaction } from './schemas';

/**
 * One date a recurring payment falls on, and whether it has been paid.
 */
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

/**
 * Works out what an account holds from its opening amount and every entry that touches it.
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
 * Lists every date that a recurring payment falls on in a range.
 * @param data - Everything the person has.
 * @param data.recurring - The recurring payments.
 * @param data.transactions - Entries, which tell what is paid already.
 * @param from - First date wanted.
 * @param to - Last date wanted.
 * @returns Each date a recurring payment falls on in the range, oldest first.
 */
export function dueBetween(
    { recurring, transactions }: Pick<Data, 'recurring' | 'transactions'>,
    from: string,
    to: string,
): Due[] {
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

const BILL_STATES = ['overdue', 'coming', 'later', 'paid', 'ended'] as const; // in the order the list shows them

/**
 * One row of the bills list. "coming" is due within a week, "later" is the next date after that.
 */
export type Bill = Due & { state: (typeof BILL_STATES)[number] };

/**
 * Lists every recurring expense by what it needs: a row for each unpaid date in the last 90 days and one for the
 * next date within a week, or else one row that says it is paid, when it is due next, or that it has ended.
 * @param data - Everything the person has.
 * @param today - Current date.
 * @returns The rows, late ones first.
 */
export function billList(data: Data, today: string): Bill[] {
    const thisMonth = monthRange(today.slice(0, 7)).from;

    return data.recurring
        .filter((rule) => rule.kind === 'expense')
        .flatMap((rule): Bill[] => {
            const one = { ...data, recurring: [rule] };
            const near = dueBetween(one, addDays(today, -90), addDays(today, 7));
            const coming = near.find((item) => !item.paid && item.due >= today); // a weekly one can have two dates in it
            const unpaid = near.filter((item) => !item.paid && (item.due < today || item === coming));
            if (unpaid.length) {
                return unpaid.map((item) => ({ ...item, state: item.due < today ? 'overdue' : 'coming' }));
            }

            const settled = near.findLast((item) => item.due >= thisMonth);
            if (settled) return [{ ...settled, state: 'paid' }];

            const ahead = dueBetween(one, addDays(today, 8), addDays(today, 366));
            const next = ahead.find((item) => !item.paid);
            if (next) return [{ ...next, state: 'later' }];
            if (ahead.length) return [{ ...ahead[0], state: 'paid' }];

            const { id, name, kind, amount, category, accountId, start, end } = rule;
            const row = { recurringId: id, name, kind, amount, category, accountId, paid: false };
            // Without a date in the coming year it starts after that, or it has an end that has passed.
            return [start > today ? { ...row, due: start, state: 'later' } : { ...row, due: end!, state: 'ended' }];
        })
        .sort((a, b) => BILL_STATES.indexOf(a.state) - BILL_STATES.indexOf(b.state) || a.due.localeCompare(b.due));
}

/**
 * Adds up amounts.
 * @param items - Entries with an amount.
 * @returns The total in hundredths.
 */
function sum(items: { amount: number }[]) {
    return items.reduce((total, item) => total + item.amount, 0);
}

/**
 * Sums one month.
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
 * Sums one year, month by month.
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
    /**
     * Adds up one figure of every month.
     * @param key - Which figure.
     * @returns The total of the year in hundredths.
     */
    const total = (key: 'income' | 'expense' | 'net' | 'stillToPay') =>
        months.reduce((value, item) => value + item[key], 0);
    const yearlyCost = sum(
        dueBetween(data, `${year}-01-01`, `${year}-12-31`).filter((item) => item.kind === 'expense'),
    );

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
