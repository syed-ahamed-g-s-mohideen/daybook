import type { MonthSummary, YearSummary } from '../../../shared/budget';
import type { Api } from '@pw/utils/api';
import { expect, test } from '@pw/fixtures/test';

/**
 * Adds a bank account.
 * @param api - The API of the workspace.
 * @returns Its id.
 */
const newAccount = async (api: Api) => (await api.add('accounts', { name: 'Bank', type: 'bank', opening: 0 })).id;

/**
 * Builds a monthly recurring payment.
 * @param accountId - Account that pays.
 * @param over - Fields that differ.
 * @returns The payment to add.
 */
const bill = (accountId: string, over: object) => ({
    name: 'Bill',
    kind: 'expense',
    amount: 10_000,
    accountId,
    category: 'utilities',
    every: 'monthly',
    start: '2026-06-05',
    ...over,
});

/**
 * Asks for the summary of a month.
 * @param api - The API of the workspace.
 * @param value - Month as YYYY-MM.
 * @returns The summary.
 */
const month = (api: Api, value: string) =>
    api.verifyCall<MonthSummary>('GET', `/api/summary/month?month=${value}`, 200);

const DUE_DATES: [what: string, every: string, start: string, month: string, dates: string[]][] = [
    ['the 31st in February', 'monthly', '2026-01-31', '2026-02', ['2026-02-28']],
    ['the 31st in a leap February', 'monthly', '2026-01-31', '2028-02', ['2028-02-29']],
    ['the 30th once February has passed', 'monthly', '2026-01-30', '2026-03', ['2026-03-30']],
    ['a leap day in a common year', 'yearly', '2028-02-29', '2029-02', ['2029-02-28']],
    ['a leap day four years on', 'yearly', '2028-02-29', '2032-02', ['2032-02-29']],
    [
        'a month with five weeks',
        'weekly',
        '2026-06-01',
        '2026-06',
        ['2026-06-01', '2026-06-08', '2026-06-15', '2026-06-22', '2026-06-29'],
    ],
    ['the month before the first date', 'monthly', '2026-07-05', '2026-06', []],
];

for (const [what, every, start, wanted, dates] of DUE_DATES) {
    // Test Description: the month lists the right due dates and totals them as still to pay.
    test(`due dates: ${what}`, { tag: '@regression' }, async ({ api }) => {
        await api.add('recurring', bill(await newAccount(api), { every, start }));

        const summary = await month(api, wanted);

        expect(summary.due.map((item) => item.due)).toEqual(dates);
        expect(summary.stillToPay).toBe(dates.length * 10_000);
    });
}

// Test Description: the last date is still due and nothing follows it.
test('a payment stops after its last date', { tag: '@regression' }, async ({ api }) => {
    await api.add('recurring', bill(await newAccount(api), { end: '2026-08-05' }));

    expect((await month(api, '2026-08')).due.map((item) => item.due)).toEqual(['2026-08-05']);
    expect((await month(api, '2026-09')).due).toEqual([]);
});

// Test Description: paying one date settles only that date, and removing the payment reopens it.
test('paying one date leaves the others unpaid', { tag: '@smoke' }, async ({ api }) => {
    const accountId = await newAccount(api);
    const { id: recurringId } = await api.add('recurring', bill(accountId, {}));
    const paid = await api.add('transactions', {
        date: '2026-06-07',
        kind: 'expense',
        amount: 10_000,
        accountId,
        category: 'utilities',
        note: 'Bill',
        recurringId,
        due: '2026-06-05',
    });

    expect(await month(api, '2026-06')).toMatchObject({ expense: 10_000, stillToPay: 0, due: [{ paid: true }] });
    expect(await month(api, '2026-07')).toMatchObject({ expense: 0, stillToPay: 10_000, due: [{ paid: false }] });

    await api.verifyCall('DELETE', `/api/transactions/${paid.id}`, 204);
    expect(await month(api, '2026-06')).toMatchObject({ expense: 0, stillToPay: 10_000, due: [{ paid: false }] });
});

// Test Description: paying a bill early counts the spending in the payment month and settles its due month.
test('a bill paid in the previous month settles its due month', { tag: '@regression' }, async ({ api }) => {
    const accountId = await newAccount(api);
    const { id: recurringId } = await api.add('recurring', bill(accountId, { start: '2026-07-02' }));
    await api.add('transactions', {
        date: '2026-06-29',
        kind: 'expense',
        amount: 10_000,
        accountId,
        category: 'utilities',
        note: 'Bill',
        recurringId,
        due: '2026-07-02',
    });

    expect(await month(api, '2026-06')).toMatchObject({ expense: 10_000, stillToPay: 0, due: [] });
    expect(await month(api, '2026-07')).toMatchObject({
        expense: 0,
        stillToPay: 0,
        due: [{ due: '2026-07-02', paid: true }],
    });
});

// Test Description: removing a recurring payment keeps what was already paid.
test('removing a payment keeps its history', { tag: '@regression' }, async ({ api }) => {
    const accountId = await newAccount(api);
    const { id } = await api.add('recurring', bill(accountId, {}));
    await api.add('transactions', {
        date: '2026-06-05',
        kind: 'expense',
        amount: 10_000,
        accountId,
        category: 'utilities',
        note: 'Bill',
        recurringId: id,
        due: '2026-06-05',
    });

    await api.verifyCall('DELETE', `/api/recurring/${id}`, 204);

    expect(await month(api, '2026-06')).toMatchObject({ expense: 10_000, stillToPay: 0, due: [] });
});

// Test Description: expected income counts as still to receive, never as still to pay.
test('expected income is not a bill', { tag: '@regression' }, async ({ api }) => {
    await api.add('recurring', bill(await newAccount(api), { kind: 'income', category: 'salary' }));

    expect(await month(api, '2026-06')).toMatchObject({ stillToReceive: 10_000, stillToPay: 0, income: 0 });
});

// Test Description: the year adds each month and prices only the payments that run in it.
test('the year summary figures', { tag: '@regression' }, async ({ api }) => {
    const accountId = await newAccount(api);
    const payments = [
        { every: 'weekly', start: '2026-01-01', amount: 10_000 }, // 53 Thursdays in 2026
        { every: 'monthly', start: '2026-03-15', amount: 200_000 },
        { every: 'yearly', start: '2026-11-01', amount: 1_200_000 },
        { every: 'monthly', start: '2025-01-10', end: '2025-12-10', amount: 7_000 },
        { every: 'monthly', start: '2027-01-10', amount: 9_000 },
        { every: 'monthly', start: '2027-01-10', amount: 500_000, kind: 'income' },
    ];
    for (const payment of payments) await api.add('recurring', bill(accountId, payment));
    const money = { accountId, category: 'other', note: '' };
    for (const [date, kind, amount] of [
        ['2025-12-31', 'expense', 999],
        ['2026-01-01', 'income', 5_000_000],
        ['2026-01-31', 'expense', 100_000],
        ['2026-12-31', 'expense', 300_000],
        ['2027-01-01', 'income', 999],
    ]) {
        await api.add('transactions', { ...money, date, kind, amount });
    }

    const year = await api.verifyCall<YearSummary>('GET', '/api/summary/year?year=2026', 200);

    expect(year).toMatchObject({
        income: 5_000_000,
        expense: 400_000,
        net: 4_600_000,
        stillToPay: 3_730_000,
        recurringPerYear: 3_730_000,
        recurringPerMonth: 310_833,
    });
    expect(year.months[0]).toMatchObject({ income: 5_000_000, expense: 100_000, net: 4_900_000, stillToPay: 50_000 });
    expect(year.months[10]).toMatchObject({ stillToPay: 1_440_000 });
    expect(year.months[11]).toMatchObject({ expense: 300_000, net: -300_000, stillToPay: 250_000 });

    const before = await api.verifyCall<YearSummary>('GET', '/api/summary/year?year=2025', 200);
    expect(before.recurringPerYear).toBe(84_000);
});
