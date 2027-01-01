import { TODAY } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';
import { SAMPLE } from '../../sample';

type Today = {
    tasks: { title: string }[];
    events: { title: string }[];
    payments: { name: string }[];
    overdue: { name: string }[];
};

// Test Description: the currency starts as INR, changes and rejects unknown codes.
test('settings keep the currency', { tag: '@smoke' }, async ({ api }) => {
    expect(await api.verifyCall('GET', '/api/settings', 200)).toEqual({ currency: 'INR' });
    await api.verifyCall('PUT', '/api/settings', 200, { currency: 'EUR' });
    await api.verifyCall('PUT', '/api/settings', 400, { currency: 'ABC' });
    await api.verifyCall('PUT', '/api/settings', 400, {});
    expect(await api.verifyCall('GET', '/api/settings', 200)).toEqual({ currency: 'EUR' });
});

// Test Description: the sample month adds up, largest category first.
test('the sample month adds up', { tag: '@smoke' }, async ({ api }) => {
    await api.loadSample();

    expect(await api.verifyCall('GET', '/api/summary/month?month=2026-06', 200)).toMatchObject({
        income: 6_000_000,
        expense: 1_546_000,
        net: 4_454_000,
        stillToPay: 2_147_500,
        stillToReceive: 1_360_000,
        byCategory: [
            { category: 'groceries', amount: 315_000 },
            { category: 'shopping', amount: 306_000 },
            { category: 'food', amount: 193_000 },
            { category: 'utilities', amount: 170_000 },
            { category: 'entertainment', amount: 145_000 },
            { category: 'education', amount: 138_000 },
            { category: 'transport', amount: 112_000 },
            { category: 'health', amount: 89_000 },
            { category: 'travel', amount: 78_000 },
        ],
        due: [
            { name: SAMPLE.bill.rent },
            { name: 'Internet' },
            { name: 'Cloud storage' },
            { name: 'Flat share' },
            { name: 'Electricity' },
            { name: 'Phone' },
            { name: SAMPLE.bill.music },
            { name: 'Gym membership' },
            { name: 'Weekend tutoring' },
            { name: 'Water bill' },
            { name: 'Streaming' },
            { name: 'Deposit interest' },
        ],
    });
});

// Test Description: today lists open tasks that are due or overdue, and nothing later.
test('today lists overdue and due tasks only', { tag: '@regression' }, async ({ api }) => {
    const task = { priority: 'normal', done: false };
    await api.add('todos', { ...task, title: 'Overdue', due: '2026-06-01' });
    await api.add('todos', { ...task, title: 'Due today', due: TODAY });
    await api.add('todos', { ...task, title: 'Tomorrow', due: '2026-06-11' });
    await api.add('todos', { ...task, title: 'Finished', due: '2026-06-01', done: true });
    await api.add('todos', { ...task, title: 'Someday' });

    const today = await api.verifyCall<Today>('GET', `/api/today?date=${TODAY}`, 200);

    expect(today.tasks.map((item) => item.title)).toEqual(['Overdue', 'Due today']);
});

// Test Description: today's events include repeats, in time order.
test("today's events are in time order", { tag: '@regression' }, async ({ api }) => {
    await api.add('events', { title: 'Evening', start: TODAY, time: '18:00', repeat: 'none' });
    await api.add('events', { title: 'Weekly', start: '2026-06-03', time: '08:00', repeat: 'weekly' });
    await api.add('events', { title: 'All day', start: TODAY, repeat: 'none' });
    await api.add('events', { title: 'Ended', start: '2026-06-01', repeat: 'daily', end: '2026-06-09' });
    await api.add('events', { title: 'Tomorrow', start: '2026-06-11', repeat: 'none' });

    const today = await api.verifyCall<Today>('GET', `/api/today?date=${TODAY}`, 200);

    expect(today.events.map((item) => item.title)).toEqual(['All day', 'Weekly', 'Evening']);
});

// Test Description: coming payments cover today to seven days on, soonest first.
test('coming payments stop after seven days', { tag: '@regression' }, async ({ api }) => {
    const { id: accountId } = await api.add('accounts', { name: 'Bank', type: 'bank', opening: 0 });
    const payment = { kind: 'expense', amount: 100, accountId, category: 'other', every: 'yearly' };
    await api.add('recurring', { ...payment, name: 'Day seven', start: '2026-06-17' });
    await api.add('recurring', { ...payment, name: 'Today', start: TODAY });
    await api.add('recurring', { ...payment, name: 'Day eight', start: '2026-06-18' });
    await api.add('recurring', { ...payment, name: 'Yesterday', start: '2026-06-09' });

    const today = await api.verifyCall<Today>('GET', `/api/today?date=${TODAY}`, 200);

    expect(today.payments.map((item) => item.name)).toEqual(['Today', 'Day seven']);
    expect(today.overdue.map((item) => item.name)).toEqual(['Yesterday']);
});

// Test Description: coming payments cross a year boundary within seven days.
test('coming payments cross into the new year', { tag: '@regression' }, async ({ api }) => {
    const { id: accountId } = await api.add('accounts', { name: 'Bank', type: 'bank', opening: 0 });
    const payment = { kind: 'expense', amount: 100, accountId, category: 'other', every: 'yearly' };
    await api.add('recurring', { ...payment, name: 'New year bill', start: '2027-01-03' });

    const today = await api.verifyCall<Today>('GET', '/api/today?date=2026-12-29', 200);

    expect(today.payments.map((item) => item.name)).toEqual(['New year bill']);
});

// Test Description: money on today's card is this month's only.
test('today counts this month only', { tag: '@regression' }, async ({ api }) => {
    const { id: accountId } = await api.add('accounts', { name: 'Bank', type: 'bank', opening: 0 });
    const money = { accountId, kind: 'expense', category: 'other', note: '' };
    await api.add('transactions', { ...money, date: '2026-05-31', amount: 1 });
    await api.add('transactions', { ...money, date: '2026-06-01', amount: 20 });
    await api.add('transactions', { ...money, date: '2026-06-30', amount: 300 });

    expect(await api.verifyCall('GET', `/api/today?date=${TODAY}`, 200)).toMatchObject({ spent: 320, income: 0 });
});

// Test Description: a long-running repeat still lands on the right days years later.
test('old repeats are placed correctly years later', { tag: '@regression' }, async ({ api }) => {
    await api.add('events', { title: 'Weekly', start: '2020-01-01', repeat: 'weekly' });
    await api.add('events', { title: 'Monthly', start: '2020-01-31', repeat: 'monthly' });

    const agenda = await api.verifyCall<{ on: string; title: string }[]>(
        'GET',
        '/api/agenda?from=2026-06-10&to=2026-06-30',
        200,
    );

    expect(agenda.map((entry) => `${entry.on} ${entry.title}`)).toEqual([
        '2026-06-10 Weekly',
        '2026-06-17 Weekly',
        '2026-06-24 Weekly',
        '2026-06-30 Monthly',
    ]);
});

// Test Description: the agenda orders by date then time and honours the end date.
test('the agenda orders entries', { tag: '@regression' }, async ({ api }) => {
    await api.add('events', { title: 'Late', start: TODAY, time: '18:00', repeat: 'daily', end: '2026-06-11' });
    await api.add('events', { title: 'All day', start: '2026-06-11', repeat: 'none' });

    const agenda = await api.verifyCall<{ on: string; title: string }[]>(
        'GET',
        `/api/agenda?from=${TODAY}&to=2026-06-30`,
        200,
    );

    expect(agenda.map((entry) => `${entry.on} ${entry.title}`)).toEqual([
        '2026-06-10 Late',
        '2026-06-11 All day',
        '2026-06-11 Late',
    ]);
});

// Test Description: the longest range allowed is 366 days after the start.
test('the agenda accepts a range of 366 days', { tag: '@regression' }, async ({ api }) => {
    await api.add('events', { title: 'Daily', start: '2026-01-01', repeat: 'daily' });

    const agenda = await api.verifyCall<unknown[]>('GET', '/api/agenda?from=2026-01-01&to=2027-01-02', 200);

    expect(agenda).toHaveLength(367);
});

const REFUSED = [
    '/api/today',
    '/api/today?date=10-06-2026',
    '/api/summary/month?month=2026-13',
    '/api/summary/year?year=26',
    '/api/agenda?from=2026-06-10',
    '/api/agenda?from=2026-06-10&to=2026-06-09',
    '/api/agenda?from=2026-01-01&to=2027-01-03',
];

for (const url of REFUSED) {
    // Test Description: a missing or out of range parameter is refused.
    test(`refuses ${url}`, { tag: '@regression' }, async ({ api }) => {
        await api.verifyCall('GET', url, 400);
    });
}
