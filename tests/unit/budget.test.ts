import { describe, expect, it } from 'vitest';
import { balance, billList, dueBetween, monthSummary, yearSummary } from '../../shared/budget';
import { emptyData, type Account, type Data, type Recurring, type Transaction } from '../../shared/schemas';

const bank: Account = { id: 'bank', name: 'Bank', type: 'bank', opening: 10_000 };

/**
 * Builds a purchase of one hundred paise from the bank.
 * @param changes - Fields that differ.
 * @returns The transaction.
 */
const spend = (changes: Partial<Transaction> = {}): Transaction => ({
    id: 'x',
    date: '2026-03-15',
    kind: 'expense',
    amount: 100,
    accountId: 'bank',
    category: 'food',
    note: '',
    ...changes,
});

/**
 * Builds a monthly rent.
 * @param changes - Fields that differ.
 * @returns The recurring payment.
 */
const repeating = (changes: Partial<Recurring> = {}): Recurring => ({
    id: 'r',
    name: 'Rent',
    kind: 'expense',
    amount: 1_000,
    accountId: 'bank',
    category: 'rent',
    every: 'monthly',
    start: '2026-01-05',
    ...changes,
});

/**
 * Builds the data of a person with one account.
 * @param changes - Lists to fill.
 * @returns The data.
 */
const data = (changes: Partial<Data>): Data => ({ ...emptyData(), accounts: [bank], ...changes });

describe('balance', () => {
    const transactions = [
        spend({ kind: 'income', amount: 5_000 }),
        spend({ amount: 700 }),
        spend({ kind: 'transfer', amount: 2_000, toAccountId: 'cash' }),
        spend({ kind: 'transfer', amount: 300, accountId: 'cash', toAccountId: 'bank' }),
        spend({ amount: 9_999, accountId: 'card' }),
    ];

    it('adds income and incoming transfers and takes off spending and outgoing transfers', () => {
        expect(balance(bank, transactions)).toBe(10_000 + 5_000 - 700 - 2_000 + 300);
    });

    it('moves money between accounts without changing what they hold together', () => {
        const cash: Account = { id: 'cash', name: 'Cash', type: 'cash', opening: 0 };
        const transfer = [spend({ kind: 'transfer', amount: 2_000, toAccountId: 'cash' })];

        expect(balance(bank, transfer)).toBe(8_000);
        expect(balance(cash, transfer)).toBe(2_000);
    });

    it('is the opening amount when nothing has happened', () => {
        expect(balance(bank, [])).toBe(10_000);
    });
});

describe('billList', () => {
    const today = '2026-12-31';
    /**
     * Builds the payment of the rent for one date.
     * @param due - Due date that it pays.
     * @returns The transaction.
     */
    const paidFor = (due: string) => spend({ recurringId: 'r', due });
    /**
     * Lists the bills of one recurring payment.
     * @param rule - Fields of the payment.
     * @param transactions - What was paid.
     * @returns Date and state of each bill.
     */
    const rows = (rule: Partial<Recurring>, transactions: Transaction[] = []) =>
        billList(data({ recurring: [repeating(rule)], transactions }), today).map(
            ({ due, state }) => `${due} ${state}`,
        );

    it('gives one row for each late date, and one for the date within a week', () => {
        expect(rows({ start: '2026-10-05' })).toEqual([
            '2026-10-05 overdue',
            '2026-11-05 overdue',
            '2026-12-05 overdue',
            '2027-01-05 coming',
        ]);
    });

    it('shows a weekly payment once, at its next date', () => {
        expect(rows({ every: 'weekly', start: '2026-12-31' })).toEqual(['2026-12-31 coming']);
        expect(rows({ every: 'weekly', start: '2026-12-31' }, [paidFor('2026-12-31')])).toEqual(['2027-01-07 coming']);
    });

    it('shows a yearly payment that was paid this year at its next date', () => {
        expect(rows({ every: 'yearly', start: '2025-03-10' }, [paidFor('2026-03-10')])).toEqual(['2027-03-10 later']);
    });

    it('never calls a payment that ended long ago overdue', () => {
        const ended = repeating({ start: '2025-01-05', end: '2025-06-30' });

        expect(billList(data({ recurring: [ended] }), today)).toEqual([
            {
                recurringId: 'r',
                name: 'Rent',
                kind: 'expense',
                amount: 1_000,
                category: 'rent',
                accountId: 'bank',
                due: '2025-06-30',
                paid: false,
                state: 'ended',
            },
        ]);
    });

    it('calls a payment ended once its last date, in an earlier month, is paid', () => {
        expect(rows({ start: '2026-11-05', end: '2026-11-30' }, [paidFor('2026-11-05')])).toEqual(['2026-11-30 ended']);
    });

    it('stamps a payment that was paid on the first of this month', () => {
        expect(rows({ every: 'yearly', start: '2026-12-01' }, [paidFor('2026-12-01')])).toEqual(['2026-12-01 paid']);
    });

    it('stamps a payment as paid until its next date is a week away', () => {
        expect(rows({ start: '2026-12-31' })).toEqual(['2026-12-31 coming']);
        expect(rows({ start: '2026-12-31' }, [paidFor('2026-12-31')])).toEqual(['2026-12-31 paid']);
        expect(rows({ start: '2026-12-05' }, [paidFor('2026-12-05')])).toEqual(['2027-01-05 coming']);
    });

    it('stamps a payment that was paid ahead', () => {
        expect(rows({ start: '2027-01-03' }, [paidFor('2027-01-03')])).toEqual(['2027-01-03 paid']);
        expect(rows({ every: 'yearly', start: '2027-03-10' }, [paidFor('2027-03-10')])).toEqual(['2027-03-10 paid']);
    });

    it('shows a payment that starts in more than a year', () => {
        expect(rows({ every: 'yearly', start: '2028-05-01' })).toEqual(['2028-05-01 later']);
    });

    it('puts late payments first and leaves out income', () => {
        const recurring = [
            repeating({ id: 'a', name: 'Paid', start: '2026-12-20' }),
            repeating({ id: 'b', name: 'Later', start: '2027-02-01' }),
            repeating({ id: 'c', name: 'Late', start: '2026-12-28' }),
            repeating({ id: 'd', name: 'Salary', kind: 'income', category: 'salary' }),
        ];
        const transactions = [spend({ recurringId: 'a', due: '2026-12-20' })];

        const names = billList(data({ recurring, transactions }), today).map(({ name }) => name);

        expect(names).toEqual(['Late', 'Later', 'Paid']);
    });
});

describe('dueBetween', () => {
    it('lists each date oldest first, then by name', () => {
        const recurring = [
            repeating({ id: 'w', name: 'Water', start: '2026-03-10' }),
            repeating({ id: 'g', name: 'Gym', start: '2026-03-10' }),
            repeating({ id: 'm', name: 'Milk', every: 'weekly', start: '2026-03-02', end: '2026-03-09' }),
        ];

        const due = dueBetween(data({ recurring }), '2026-03-01', '2026-03-31');

        expect(due.map((item) => `${item.due} ${item.name}`)).toEqual([
            '2026-03-02 Milk',
            '2026-03-09 Milk',
            '2026-03-10 Gym',
            '2026-03-10 Water',
        ]);
    });

    it('marks only the date a transaction paid', () => {
        const due = dueBetween(
            data({ recurring: [repeating()], transactions: [spend({ recurringId: 'r', due: '2026-02-05' })] }),
            '2026-01-01',
            '2026-03-31',
        );

        expect(due.map((item) => item.paid)).toEqual([false, true, false]);
    });
});

describe('monthSummary', () => {
    const everything = data({
        transactions: [
            spend({ date: '2028-01-31', amount: 1 }),
            spend({ date: '2028-02-01', amount: 200 }),
            spend({ date: '2028-02-10', amount: 900, category: 'travel' }),
            spend({ date: '2028-02-29', amount: 300 }),
            spend({ date: '2028-02-15', kind: 'income', amount: 5_000, category: 'salary' }),
            spend({ date: '2028-02-15', kind: 'transfer', amount: 4_000, toAccountId: 'cash' }),
            spend({ date: '2028-03-01', amount: 2 }),
        ],
        recurring: [
            repeating({ start: '2028-02-05' }),
            repeating({ id: 's', name: 'Salary', kind: 'income', amount: 7_000, start: '2028-02-28' }),
        ],
    });

    it('totals the month from its first to its last day and leaves transfers out', () => {
        expect(monthSummary(everything, '2028-02')).toMatchObject({
            month: '2028-02',
            income: 5_000,
            expense: 1_400,
            net: 3_600,
            stillToPay: 1_000,
            stillToReceive: 7_000,
        });
    });

    it('ranks spending by category, largest first', () => {
        expect(monthSummary(everything, '2028-02').byCategory).toEqual([
            { category: 'travel', amount: 900 },
            { category: 'food', amount: 500 },
        ]);
    });

    it('no longer expects a payment that has been made', () => {
        const paid = data({
            recurring: [repeating()],
            transactions: [spend({ date: '2026-01-05', amount: 1_000, recurringId: 'r', due: '2026-01-05' })],
        });

        expect(monthSummary(paid, '2026-01')).toMatchObject({ stillToPay: 0, expense: 1_000 });
    });

    it('is all zeros for an empty month', () => {
        expect(monthSummary(emptyData(), '2026-06')).toEqual({
            month: '2026-06',
            income: 0,
            expense: 0,
            net: 0,
            stillToPay: 0,
            stillToReceive: 0,
            byCategory: [],
            due: [],
        });
    });
});

describe('yearSummary', () => {
    it('has every month and adds them up', () => {
        const year = yearSummary(
            data({
                transactions: [
                    spend({ date: '2025-12-31', amount: 1 }),
                    spend({ date: '2026-01-01', kind: 'income', amount: 800 }),
                    spend({ date: '2026-12-31', amount: 300 }),
                    spend({ date: '2027-01-01', amount: 1 }),
                ],
                recurring: [repeating({ start: '2026-11-05' })],
            }),
            '2026',
        );

        expect(year.months.map((item) => item.month)).toEqual(
            Array.from({ length: 12 }, (_, index) => `2026-${String(index + 1).padStart(2, '0')}`),
        );
        expect(year.months[11]).toEqual({ month: '2026-12', income: 0, expense: 300, net: -300, stillToPay: 1_000 });
        expect(year).toMatchObject({ year: '2026', income: 800, expense: 300, net: 500, stillToPay: 2_000 });
    });

    it('prices each recurring expense by its real dates in the year and leaves income out', () => {
        const recurring = [
            repeating({ every: 'weekly', amount: 100, start: '2026-01-01' }),
            repeating({ every: 'monthly', amount: 1_000, start: '2026-01-05' }),
            repeating({ every: 'yearly', amount: 6, start: '2026-01-05' }),
            repeating({ kind: 'income', amount: 99_999, start: '2026-01-05' }),
        ];

        expect(yearSummary(data({ recurring }), '2026')).toMatchObject({
            recurringPerYear: 100 * 53 + 1_000 * 12 + 6,
            recurringPerMonth: Math.round((100 * 53 + 1_000 * 12 + 6) / 12),
        });
    });

    it.each([
        ['ended the year before', { start: '2025-01-01', end: '2025-12-31' }, 0],
        ['ends on the first day of the year', { start: '2025-01-01', end: '2026-01-01' }, 1_000],
        ['starts on the last day of the year', { start: '2026-12-31' }, 1_000],
        ['has not started until the year after', { start: '2027-01-01' }, 0],
    ])('counts only the due dates that fall in the year when a payment %s', (_, dates, cost) => {
        expect(yearSummary(data({ recurring: [repeating(dates)] }), '2026').recurringPerYear).toBe(cost);
    });
});
