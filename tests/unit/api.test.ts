import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../server/app';
import { fileStore } from '../../server/fileStore';
import { openApi } from '../../server/openapi';
import { browserStore, memoryStore } from '../../server/store';
import * as schemas from '../../shared/schemas';
import { client, tempFolder } from './helpers';

afterEach(() => vi.restoreAllMocks());

/**
 * Makes an app with two accounts, which payments need.
 * @returns The client, the ids and an item of each kind that uses an account.
 */
const withAccounts = async () => {
    const api = client();
    const bank = await api.add('accounts', { name: 'Bank', type: 'bank', opening: 10_000 });
    const cash = await api.add('accounts', { name: 'Cash', type: 'cash', opening: 0 });
    const purchase = {
        date: '2026-03-15',
        kind: 'expense',
        amount: 500,
        accountId: bank,
        category: 'food',
        note: '',
    };
    const rent = {
        name: 'Rent',
        kind: 'expense',
        amount: 900,
        accountId: bank,
        category: 'rent',
        every: 'monthly',
        start: '2026-03-01',
    };

    return { ...api, bank, cash, purchase, rent };
};

/**
 * Reads what every account holds.
 * @param api - The client.
 * @returns The balances by account name.
 */
const balances = async (api: ReturnType<typeof client>) => {
    const { body } = await api.send<{ name: string; balance: number }[]>('GET', '/accounts');

    return Object.fromEntries(body.map((item) => [item.name, item.balance]));
};

type Setup = Awaited<ReturnType<typeof withAccounts>>;

describe.each<[string, (setup: Setup) => Record<string, unknown>, Record<string, unknown>]>([
    ['notes', () => ({ title: 'Idea', body: 'Text', pinned: false }), { pinned: true }],
    ['todos', () => ({ title: 'Call', priority: 'low', done: false }), { done: true }],
    ['checklists', () => ({ name: 'Packing', items: [{ id: 'i1', text: 'Bag', done: false }] }), { name: 'Trip' }],
    ['events', () => ({ title: 'Lunch', start: '2026-03-01', repeat: 'none' }), { time: '12:30' }],
    ['accounts', () => ({ name: 'Card', type: 'card', opening: -100 }), { name: 'Visa' }],
    ['transactions', (setup) => setup.purchase, { amount: 750 }],
    ['recurring', (setup) => setup.rent, { every: 'yearly' }],
])('/api/%s', (collection, build, change) => {
    /**
     * Makes an app with one item and a way to find it.
     * @returns The client, the item and the finder.
     */
    const withItem = async () => {
        const setup = await withAccounts();
        const sent = build(setup);
        const added = await setup.send<{ id: string }>('POST', `/${collection}`, sent);
        /**
         * Finds the item in the list.
         * @returns The item, or nothing.
         */
        const find = async () => {
            const { body } = await setup.send<{ id: string }[]>('GET', `/${collection}`);
            return body.find((item) => item.id === added.body.id);
        };

        return { ...setup, sent, added, path: `/${collection}/${added.body.id}`, find };
    };

    it('adds an item with a new id and lists it', async () => {
        const { sent, added, find } = await withItem();

        expect(added.status).toBe(201);
        expect(added.body).toEqual({ ...sent, id: expect.stringMatching(/^[0-9a-f]{24}$/) });
        expect(await find()).toMatchObject(added.body);
    });

    it('changes only the fields sent', async () => {
        const { send, added, path, find } = await withItem();

        const changed = await send('PATCH', path, change);

        expect(changed).toEqual({ status: 200, body: { ...added.body, ...change } });
        expect(await find()).toMatchObject(changed.body);
    });

    it('removes an item', async () => {
        const { send, path, find } = await withItem();

        expect(await send('DELETE', path)).toEqual({ status: 204, body: undefined });
        expect(await find()).toBeUndefined();
    });

    it('refuses an unknown field, both when adding and when changing', async () => {
        const { send, sent, path } = await withItem();

        expect((await send('POST', `/${collection}`, { ...sent, extra: 1 })).status).toBe(400);
        expect((await send('PATCH', path, { extra: 1 })).status).toBe(400);
        expect((await send('PATCH', path, { id: 'mine' })).status).toBe(400);
    });

    it.each(['PATCH', 'DELETE'])('answers 404 to %s of an item that is not there', async (method) => {
        const { send } = await withAccounts();

        const answer = await send(method, `/${collection}/missing`, method === 'PATCH' ? change : undefined);

        expect(answer).toEqual({ status: 404, body: { error: 'No such item' } });
    });
});

describe('what the API refuses', () => {
    it.each([
        ['not JSON', '{', 'body: is not JSON'],
        ['empty', '', 'body: is not JSON'],
    ])('a body that is %s', async (_, body, error) => {
        const { send, add } = client();
        const id = await add('notes', { title: 'Idea', body: '', pinned: false });

        for (const answer of [
            await send('POST', '/notes', body),
            await send('PATCH', `/notes/${id}`, body),
            await send('PUT', '/settings', body),
        ]) {
            expect(answer).toEqual({ status: 400, body: { error } });
        }
    });

    it.each(['null', '[1]', '"text"'])('a body that is %s instead of an object', async (body) => {
        const { send, add } = client();
        const id = await add('notes', { title: 'Idea', body: '', pinned: false });

        const answers = [await send('POST', '/notes', body), await send('PATCH', `/notes/${id}`, body)];

        for (const answer of answers) {
            expect(answer).toEqual({ status: 400, body: { error: expect.stringMatching(/^body: /) } });
        }
    });

    it('names the field that is wrong, however deep', async () => {
        const { send } = client();

        const answer = await send('POST', '/checklists', { name: 'A', items: [{ id: 'i', text: ' ', done: false }] });

        expect(answer).toEqual({ status: 400, body: { error: expect.stringMatching(/^items\.0\.text: /) } });
    });

    it.each([
        ['a date that does not exist', 'todos', { title: 'A', priority: 'low', done: false, due: '2026-02-29' }],
        ['a time past midnight', 'events', { title: 'A', start: '2026-01-01', repeat: 'none', time: '24:00' }],
        ['a fraction of a hundredth', 'accounts', { name: 'A', type: 'cash', opening: 1.5 }],
        ['a blank title', 'notes', { title: '   ', body: '', pinned: false }],
    ])('%s', async (_, collection, item) => {
        const { send } = client();

        expect((await send('POST', `/${collection}`, item)).status).toBe(400);
        expect((await send('GET', `/${collection}`)).body).toEqual([]);
    });

    it('an address it does not have', async () => {
        const { send } = client();

        expect(await send('GET', '/nothing')).toEqual({ status: 404, body: { error: 'No such address' } });
    });
});

describe('changing an item', () => {
    it('removes an optional field sent as null', async () => {
        const { send, add } = client();
        const id = await add('todos', { title: 'A', priority: 'low', done: false, due: '2026-03-01' });

        const changed = await send('PATCH', `/todos/${id}`, { due: null });

        expect(changed.body).toEqual({ id, title: 'A', priority: 'low', done: false });
    });

    it('will not remove a required field, and leaves the item as it was', async () => {
        const { send, add } = client();
        const id = await add('notes', { title: 'Idea', body: '', pinned: false });

        expect((await send('PATCH', `/notes/${id}`, { title: null })).status).toBe(400);
        expect((await send('GET', '/notes')).body).toMatchObject([{ title: 'Idea' }]);
    });
});

describe('events and recurring payments', () => {
    it('cannot end before they start', async () => {
        const setup = await withAccounts();
        const event = { title: 'Trip', start: '2026-03-10', repeat: 'daily' };
        const refused = { status: 400, body: { error: 'end: is before the start' } };

        for (const [collection, item] of [
            ['events', event],
            ['recurring', setup.rent],
        ] as const) {
            expect(await setup.send('POST', `/${collection}`, { ...item, end: '2026-02-28' })).toEqual(refused);
            const id = await setup.add(collection, { ...item, end: item.start });
            expect(await setup.send('PATCH', `/${collection}/${id}`, { end: '2026-02-28' })).toEqual(refused);
        }
    });

    it('need an account that exists', async () => {
        const { send, rent } = await withAccounts();

        const answer = await send('POST', '/recurring', { ...rent, accountId: 'gone' });

        expect(answer).toEqual({ status: 400, body: { error: 'accountId: no such account' } });
    });
});

describe('transactions', () => {
    it.each([
        ['an account that does not exist', { accountId: 'gone' }, 'accountId: no such account'],
        ['a second account on an expense', { toAccountId: 'cash' }, 'toAccountId: only a transfer has one'],
        ['a transfer to nowhere', { kind: 'transfer' }, 'toAccountId: choose a different account'],
        ['a transfer to itself', { kind: 'transfer', toAccountId: 'bank' }, 'toAccountId: choose a different account'],
        ['a transfer to a missing account', { kind: 'transfer', toAccountId: 'gone' }, 'accountId: no such account'],
        ['an amount of nothing', { amount: 0 }, expect.stringMatching(/^amount: /)],
    ])('refuses %s', async (_, changes: Record<string, unknown>, error) => {
        const setup = await withAccounts();
        const ids: Record<string, string> = { bank: setup.bank, cash: setup.cash };
        const to = changes.toAccountId as string | undefined;
        const sent = { ...setup.purchase, ...changes, ...(to && { toAccountId: ids[to] ?? to }) };

        expect(await setup.send('POST', '/transactions', sent)).toEqual({ status: 400, body: { error } });
        expect((await setup.send('GET', '/transactions')).body).toEqual([]);
    });

    it('shows each account what it holds after spending and a transfer', async () => {
        const setup = await withAccounts();

        await setup.add('transactions', setup.purchase);
        await setup.add('transactions', {
            ...setup.purchase,
            kind: 'transfer',
            amount: 2_000,
            toAccountId: setup.cash,
        });

        expect(await balances(setup)).toEqual({ Bank: 7_500, Cash: 2_000 });
    });

    it('pays each due date once, and still lets that payment be edited', async () => {
        const setup = await withAccounts();
        const recurringId = await setup.add('recurring', setup.rent);
        const payment = { ...setup.purchase, recurringId, due: '2026-03-01' };
        const id = await setup.add('transactions', payment);

        expect(await setup.send('POST', '/transactions', payment)).toEqual({
            status: 400,
            body: { error: 'due: is already paid' },
        });
        expect((await setup.send('PATCH', `/transactions/${id}`, { amount: 600 })).status).toBe(200);
        await setup.add('transactions', { ...payment, due: '2026-04-01' });
        expect((await setup.send<unknown[]>('GET', '/transactions')).body).toHaveLength(2);
    });

    it('pays two bills that are due on the same day', async () => {
        const setup = await withAccounts();
        const rent = await setup.add('recurring', setup.rent);
        const power = await setup.add('recurring', { ...setup.rent, name: 'Power' });

        await setup.add('transactions', { ...setup.purchase, recurringId: rent, due: '2026-03-01' });
        const second = { ...setup.purchase, recurringId: power, due: '2026-03-01' };

        expect((await setup.send('POST', '/transactions', second)).status).toBe(201);
    });

    it('cannot move a payment to a day its bill is not due', async () => {
        const setup = await withAccounts();
        const recurringId = await setup.add('recurring', setup.rent);
        const id = await setup.add('transactions', { ...setup.purchase, recurringId, due: '2026-03-01' });

        expect(await setup.send('PATCH', `/transactions/${id}`, { due: '2026-03-02' })).toEqual({
            status: 400,
            body: { error: 'due: is not a due date of this recurring payment' },
        });
    });

    it('refuses a category of only spaces', async () => {
        const setup = await withAccounts();

        const refused = await setup.send<{ error: string }>('POST', '/transactions', {
            ...setup.purchase,
            category: '  ',
        });

        expect(refused.status).toBe(400);
        expect(refused.body.error).toMatch(/^category: /);
    });

    it('needs the second account removed when a transfer becomes an expense', async () => {
        const setup = await withAccounts();
        const id = await setup.add('transactions', { ...setup.purchase, kind: 'transfer', toAccountId: setup.cash });

        expect((await setup.send('PATCH', `/transactions/${id}`, { kind: 'expense' })).status).toBe(400);
        const changed = await setup.send('PATCH', `/transactions/${id}`, { kind: 'expense', toAccountId: null });

        expect(changed.status).toBe(200);
        expect(await balances(setup)).toEqual({ Bank: 9_500, Cash: 0 });
    });
});

describe('removing an account', () => {
    const inUse = { status: 409, body: { error: 'This account has payments. Remove them first.' } };

    it.each([
        ['pays a purchase', 'transactions', (setup: Setup) => setup.purchase],
        [
            'receives a transfer',
            'transactions',
            (setup: Setup) => ({ ...setup.purchase, accountId: setup.cash, kind: 'transfer', toAccountId: setup.bank }),
        ],
        ['has a recurring payment', 'recurring', (setup: Setup) => setup.rent],
    ])('is refused while it %s', async (_, collection, build) => {
        const setup = await withAccounts();
        const id = await setup.add(collection, build(setup));

        expect(await setup.send('DELETE', `/accounts/${setup.bank}`)).toEqual(inUse);
        expect(Object.keys(await balances(setup))).toEqual(['Bank', 'Cash']);

        await setup.send('DELETE', `/${collection}/${id}`);
        expect((await setup.send('DELETE', `/accounts/${setup.bank}`)).status).toBe(204);
    });

    it('is allowed while only other accounts have payments', async () => {
        const setup = await withAccounts();
        const spare = await setup.add('accounts', { name: 'Spare', type: 'cash', opening: 0 });
        await setup.add('transactions', setup.purchase);
        await setup.add('transactions', { ...setup.purchase, kind: 'transfer', toAccountId: setup.cash });

        expect((await setup.send('DELETE', `/accounts/${spare}`)).status).toBe(204);
    });
});

describe('/api/settings', () => {
    it('starts in rupees and keeps a new currency', async () => {
        const { send } = client();

        expect(await send('GET', '/settings')).toEqual({ status: 200, body: { currency: 'INR' } });
        expect(await send('PUT', '/settings', { currency: 'GBP' })).toEqual({
            status: 200,
            body: { currency: 'GBP' },
        });
        expect((await send('GET', '/settings')).body).toEqual({ currency: 'GBP' });
    });

    it('refuses a currency it cannot show', async () => {
        const { send } = client();

        expect((await send('PUT', '/settings', { currency: 'XYZ' })).status).toBe(400);
        expect((await send('GET', '/settings')).body).toEqual({ currency: 'INR' });
    });
});

describe('/api/agenda', () => {
    it('lists every occurrence in the range by date and then time, untimed first', async () => {
        const { send, add } = client();
        await add('events', { title: 'Holiday', start: '2026-03-03', repeat: 'none' });
        await add('events', { title: 'Early', start: '2026-03-03', time: '07:00', repeat: 'none' });
        await add('events', { title: 'Late', start: '2026-03-02', time: '18:00', repeat: 'none' });
        await add('events', { title: 'Daily', start: '2026-03-01', time: '09:00', repeat: 'daily', end: '2026-03-02' });
        await add('events', { title: 'All day', start: '2026-03-02', repeat: 'none' });

        const { body } = await send<{ title: string; on: string }[]>('GET', '/agenda?from=2026-03-01&to=2026-03-31');

        expect(body.map((item) => `${item.on} ${item.title}`)).toEqual([
            '2026-03-01 Daily',
            '2026-03-02 All day',
            '2026-03-02 Daily',
            '2026-03-02 Late',
            '2026-03-03 Holiday',
            '2026-03-03 Early',
        ]);
    });

    it.each(['from=2026-03-01&to=2026-03-01', 'from=2028-01-01&to=2029-01-01'])('accepts %s', async (query) => {
        expect((await client().send('GET', `/agenda?${query}`)).status).toBe(200);
    });

    it.each([
        'to=2026-03-01',
        'from=2026-03-01',
        'from=2026-02-30&to=2026-03-01',
        'from=2026-03-02&to=2026-03-01',
        'from=2028-01-01&to=2029-01-02',
    ])('refuses %s', async (query) => {
        expect((await client().send('GET', `/agenda?${query}`)).status).toBe(400);
    });

    it('answers for a repeating event at the end of year 9999', async () => {
        const { send, add } = client();
        await add('events', { title: 'Far', start: '9999-12-31', repeat: 'yearly' });

        const { status, body } = await send<unknown[]>('GET', '/agenda?from=9999-12-01&to=9999-12-31');

        expect([status, body.length]).toEqual([200, 1]);
    });
});

describe('summaries', () => {
    it('summarises a month and a year', async () => {
        const setup = await withAccounts();
        await setup.add('transactions', setup.purchase);

        const month = await setup.send('GET', '/summary/month?month=2026-03');
        const year = await setup.send('GET', '/summary/year?year=2026');

        expect(month.body).toMatchObject({ expense: 500, net: -500 });
        expect(year.body).toMatchObject({ expense: 500, months: expect.objectContaining({ length: 12 }) });
    });

    it.each(['month', 'month?month=2026-13', 'month?month=2026-3', 'year', 'year?year=26'])(
        'refuses /api/summary/%s',
        async (path) => {
            expect((await client().send('GET', `/summary/${path}`)).status).toBe(400);
        },
    );
});

describe('/api/today', () => {
    it('gathers what is open, what happens, what is due within a week and what was spent', async () => {
        const setup = await withAccounts();
        const todo = { priority: 'low', done: false };
        await setup.add('todos', { ...todo, title: 'Overdue', due: '2026-03-01' });
        await setup.add('todos', { ...todo, title: 'Today', due: '2026-03-15' });
        await setup.add('todos', { ...todo, title: 'Later', due: '2026-03-16' });
        await setup.add('todos', { ...todo, title: 'Someday' });
        await setup.add('todos', { ...todo, title: 'Done', due: '2026-03-15', done: true });
        await setup.add('events', { title: 'Evening', start: '2026-03-15', time: '19:00', repeat: 'none' });
        await setup.add('events', { title: 'All day', start: '2026-03-08', repeat: 'weekly' });
        await setup.add('events', { title: 'Morning', start: '2026-03-01', time: '08:00', repeat: 'daily' });
        await setup.add('events', { title: 'Tomorrow', start: '2026-03-16', repeat: 'none' });
        await setup.add('recurring', { ...setup.rent, name: 'In a week', start: '2026-03-22' });
        await setup.add('recurring', { ...setup.rent, name: 'In eight days', start: '2026-03-23' });
        const paid = await setup.add('recurring', { ...setup.rent, name: 'Paid', start: '2026-03-16' });
        await setup.add('transactions', { ...setup.purchase, recurringId: paid, due: '2026-03-16' });
        await setup.add('transactions', { ...setup.purchase, kind: 'income', amount: 3_000, category: 'salary' });

        const { body } = await setup.send<{
            tasks: { title: string }[];
            events: { title: string }[];
            payments: { name: string }[];
        }>('GET', '/today?date=2026-03-15');

        expect(body).toMatchObject({ date: '2026-03-15', spent: 500, income: 3_000 });
        expect(body.tasks.map((item) => item.title)).toEqual(['Overdue', 'Today']);
        expect(body.events.map((item) => item.title)).toEqual(['All day', 'Morning', 'Evening']);
        expect(body.payments.map((item) => item.name)).toEqual(['In a week']);
    });

    it('lists unpaid overdue expenses from the last 90 days and drops them once paid', async () => {
        const setup = await withAccounts();
        const rent = await setup.add('recurring', { ...setup.rent, start: '2026-12-05' });
        await setup.add('recurring', { ...setup.rent, name: 'Bonus', kind: 'income', start: '2026-12-05' });
        await setup.add('recurring', {
            ...setup.rent,
            name: 'Ancient',
            start: '2026-08-01',
            end: '2026-08-01',
        });

        const before = await setup.send<{ overdue: { name: string; due: string }[] }>('GET', '/today?date=2026-12-10');
        expect(before.body.overdue).toMatchObject([{ name: 'Rent', due: '2026-12-05' }]);

        await setup.add('transactions', {
            ...setup.purchase,
            date: '2026-12-10',
            recurringId: rent,
            due: '2026-12-05',
        });
        const after = await setup.send<{ overdue: { name: string; due: string }[] }>('GET', '/today?date=2026-12-10');
        expect(after.body.overdue).toEqual([]);
    });

    it('does not call a bill overdue on the day it is due', async () => {
        const setup = await withAccounts();
        await setup.add('recurring', { ...setup.rent, start: '2026-12-10' });

        const { body } = await setup.send('GET', '/today?date=2026-12-10');

        expect(body).toMatchObject({ overdue: [], payments: [{ name: 'Rent', due: '2026-12-10' }] });
    });

    it('needs a date', async () => {
        expect((await client().send('GET', '/today')).status).toBe(400);
    });
});

describe('/api/data', () => {
    it.each(['2026-01-01', '2028-02-29', '2026-12-31'])(
        'fills in sample data that is valid around %s',
        async (date) => {
            const store = memoryStore();
            const { send } = client(createApp(store));

            expect((await send('POST', `/data/sample?date=${date}`)).status).toBe(204);

            const data = store.read('default');
            const lists = [
                [schemas.note, data.notes],
                [schemas.todo, data.todos],
                [schemas.checklist, data.checklists],
                [schemas.event, data.events],
                [schemas.account, data.accounts],
                [schemas.transaction, data.transactions],
                [schemas.recurring, data.recurring],
                [schemas.journalEntry, data.journal],
            ] as const;
            for (const [schema, list] of lists) {
                expect(list.length).toBeGreaterThan(0);
                for (const item of list) expect(schema.safeParse(item).error).toBeUndefined();
            }
        },
    );

    it('keeps the chosen currency when sample data is loaded', async () => {
        const { send } = client();
        await send('PUT', '/settings', { currency: 'USD' });

        await send('POST', '/data/sample?date=2026-03-15');

        expect((await send('GET', '/settings')).body).toEqual({ currency: 'USD' });
    });

    it('refuses sample data without a date', async () => {
        expect((await client().send('POST', '/data/sample')).status).toBe(400);
    });

    it('refuses to replace existing data unless replace=true is sent', async () => {
        const api = client();
        await api.add('notes', { title: 'Keep me', body: '', pinned: false });

        const refused = await api.send('POST', '/data/sample?date=2026-03-15');
        expect(refused).toEqual({ status: 409, body: { error: 'This workspace already has data' } });
        expect((await api.send('GET', '/notes')).body).toMatchObject([{ title: 'Keep me' }]);

        expect((await api.send('POST', '/data/sample?date=2026-03-15&replace=true')).status).toBe(204);
        expect((await api.send('GET', '/notes')).body).not.toMatchObject([{ title: 'Keep me' }]);
    });

    it('clears everything', async () => {
        const store = memoryStore();
        const { send } = client(createApp(store));
        await send('POST', '/data/sample?date=2026-03-15');

        expect((await send('DELETE', '/data')).status).toBe(204);

        expect(store.read('default')).toEqual(schemas.emptyData());
    });
});

describe('/api/journal', () => {
    const day = '/journal/2026-03-15';
    const entry = { date: '2026-03-15', text: 'A good day', mood: 'good' };

    it('starts empty, saves the entry of a day and replaces it when the day is written again', async () => {
        const { send } = client();
        expect(await send('GET', '/journal')).toEqual({ status: 200, body: [] });

        expect(await send('PUT', day, { text: 'A good day', mood: 'good' })).toEqual({ status: 200, body: entry });
        expect(await send('PUT', day, { text: '  New words\n' })).toEqual({
            status: 200,
            body: { date: '2026-03-15', text: '  New words\n' },
        });

        expect((await send('GET', '/journal')).body).toEqual([{ date: '2026-03-15', text: '  New words\n' }]);
    });

    it('keeps one entry for each day', async () => {
        const { send } = client();
        await send('PUT', day, { text: 'First' });
        await send('PUT', '/journal/2026-03-16', { text: 'Second' });

        expect((await send('GET', '/journal')).body).toEqual([
            { date: '2026-03-15', text: 'First' },
            { date: '2026-03-16', text: 'Second' },
        ]);
    });

    it.each([
        ['a mood alone', { text: '', mood: 'low' }],
        ['a line break alone', { text: '\n' }],
    ])('keeps an entry of %s', async (_, body) => {
        const { send } = client();

        expect((await send('PUT', day, body)).status).toBe(200);
        expect((await send('GET', '/journal')).body).toEqual([{ date: '2026-03-15', ...body }]);
    });

    it('removes the entry of a day that is emptied, and leaves the others', async () => {
        const { send } = client();
        await send('PUT', day, { text: 'Gone soon' });
        await send('PUT', '/journal/2026-03-16', { text: 'Stays' });

        expect(await send('PUT', day, { text: '' })).toEqual({ status: 204, body: undefined });

        expect((await send('GET', '/journal')).body).toEqual([{ date: '2026-03-16', text: 'Stays' }]);
    });

    it.each([
        ['/journal/2026-02-30', { text: 'x' }, 'date: '],
        ['/journal/yesterday', { text: 'x' }, 'date: '],
        [day, {}, 'text: '],
        [day, { text: 'x'.repeat(20_001) }, 'text: '],
        [day, { text: 'x', mood: 'elated' }, 'mood: '],
        [day, { text: 'x', date: '2026-03-16' }, 'body: '],
    ])('refuses %s with %o', async (path, body, field) => {
        const { send } = client();

        const answer = await send<{ error: string }>('PUT', path, body);

        expect(answer.status).toBe(400);
        expect(answer.body.error.startsWith(field)).toBe(true);
        expect((await send('GET', '/journal')).body).toEqual([]);
    });

    it('takes the longest text', async () => {
        expect((await client().send('PUT', day, { text: 'x'.repeat(20_000) })).status).toBe(200);
    });

    it('refuses a body that is not JSON', async () => {
        expect(await client().send('PUT', day, '{')).toEqual({ status: 400, body: { error: 'body: is not JSON' } });
    });

    it('counts as data, so sample data does not silently replace it', async () => {
        const { send } = client();
        await send('PUT', day, { text: 'Mine' });

        expect((await send('GET', '/today?date=2026-03-15')).body).toMatchObject({ empty: false });
        expect((await send('POST', '/data/sample?date=2026-03-15')).status).toBe(409);
    });

    it('is filled by the sample data with past days only, each once', async () => {
        const { send } = client();
        await send('POST', '/data/sample?date=2026-03-15');

        const { body } = await send<{ date: string }[]>('GET', '/journal');

        expect(body).toHaveLength(24);
        expect(new Set(body.map((item) => item.date)).size).toBe(24);
        expect(body.every((item) => item.date < '2026-03-15')).toBe(true);
    });
});

describe('/api/openapi.json', () => {
    it('serves the description of the API', async () => {
        const answer = await client().send('GET', '/openapi.json');

        expect(answer).toEqual({ status: 200, body: JSON.parse(JSON.stringify(openApi())) });
    });
});

describe('workspaces', () => {
    const note = { title: 'Mine', body: '', pinned: false };

    it('keeps what each cookie adds to itself', async () => {
        const app = createApp(memoryStore());
        await client(app, 'alpha').add('notes', note);

        expect((await client(app, 'alpha').send('GET', '/notes')).body).toMatchObject([note]);
        expect((await client(app, 'beta').send('GET', '/notes')).body).toEqual([]);
        expect((await client(app).send('GET', '/notes')).body).toEqual([]);
    });

    it('goes by the workspace that the page names, and not by the cookie', async () => {
        const app = createApp(memoryStore());
        const headers = { Cookie: 'workspace=beta', 'X-Workspace': 'alpha' };
        await app.request('/api/notes', { method: 'POST', headers, body: JSON.stringify(note) });

        expect((await client(app, 'alpha').send('GET', '/notes')).body).toMatchObject([note]);
        expect((await client(app, 'beta').send('GET', '/notes')).body).toEqual([]);
    });

    it('uses the default workspace without a cookie', async () => {
        const app = createApp(memoryStore());
        await client(app).add('notes', note);

        expect((await client(app, 'default').send('GET', '/notes')).body).toMatchObject([note]);
    });

    it.each(['', 'UPPER', 'a_b', '..%2Fescaped', '..%5Cescaped', 'a'.repeat(65)])(
        'refuses the name %j',
        async (name) => {
            const answer = await client(createApp(memoryStore()), name).send('GET', '/notes');

            expect(answer).toEqual({ status: 400, body: { error: 'workspace: is not a valid name' } });
        },
    );

    it('cannot be used to write outside the data folder', async () => {
        const folder = tempFolder();
        const app = createApp(fileStore(join(folder.path, 'data')));

        for (const name of ['..%2Fescaped', '../escaped', '%2E%2E%2Fescaped']) {
            expect((await client(app, name).send('POST', '/notes', note)).status).toBe(400);
        }

        expect(existsSync(join(folder.path, 'escaped.json'))).toBe(false);
        folder.remove();
    });
});

describe('requests that arrive together', () => {
    it('keeps every item when two are added at once', async () => {
        const { send, add } = client();

        await Promise.all(['One', 'Two'].map((title) => add('notes', { title, body: '', pinned: false })));

        expect((await send<unknown[]>('GET', '/notes')).body).toHaveLength(2);
    });

    it('keeps every change when two items are changed at once', async () => {
        const { send, add } = client();
        const first = await add('notes', { title: 'One', body: '', pinned: false });
        const second = await add('notes', { title: 'Two', body: '', pinned: false });

        await Promise.all([first, second].map((id) => send('PATCH', `/notes/${id}`, { pinned: true })));

        expect((await send('GET', '/notes')).body).toMatchObject([{ pinned: true }, { pinned: true }]);
    });

    it('does not undo an added item when the settings change at the same time', async () => {
        const { send, add } = client();

        await Promise.all([
            add('notes', { title: 'One', body: '', pinned: false }),
            send('PUT', '/settings', { currency: 'USD' }),
        ]);

        expect((await send<unknown[]>('GET', '/notes')).body).toHaveLength(1);
        expect((await send('GET', '/settings')).body).toEqual({ currency: 'USD' });
    });
});

describe('when something breaks', () => {
    const broken = { error: 'Something went wrong' };

    it('answers 500 without saying why, and logs the cause', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        const failure = new Error('disk is full');
        const app = createApp({
            /**
             * Fails, as a disk without room does.
             */
            read: () => {
                throw failure;
            },
            /**
             * Keeps nothing, as the request never gets this far.
             */
            write: () => {},
        });

        expect(await client(app).send('GET', '/notes')).toEqual({ status: 500, body: broken });
        expect(log).toHaveBeenCalledWith(failure);
    });

    it('does not blame the request for saved data that cannot be read', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const damaged = {
            /**
             * Gives text that is not JSON.
             * @returns The damaged text.
             */
            getItem: () => '{damaged',
            /**
             * Keeps nothing, as nothing is saved in this test.
             */
            setItem: () => {},
        };
        const app = createApp(browserStore(damaged));

        expect(await client(app).send('GET', '/notes')).toEqual({ status: 500, body: broken });
    });
});

describe('checklist items', () => {
    type List = { items: { id: string; text: string; done: boolean }[] };

    /**
     * Makes a list with two items, and a way to see them as they are saved.
     * @returns The client, the items and the reader.
     */
    const withList = async () => {
        const api = client();
        const items = [
            { id: 'a', text: 'Tent', done: false },
            { id: 'b', text: 'Torch', done: true },
        ];
        const path = `/checklists/${await api.add('checklists', { name: 'Camping', items })}/items`;
        /**
         * Reads the items as they are saved.
         * @returns The items of the list.
         */
        const saved = async () => (await api.send<List[]>('GET', '/checklists')).body[0].items;

        return { ...api, items, path, saved };
    };

    it('adds an item with a new id, unticked, after the others', async () => {
        const { send, items, path, saved } = await withList();

        const added = await send<List>('POST', path, { text: ' Map ' });

        const map = { id: expect.stringMatching(/^[0-9a-f]{24}$/), text: 'Map', done: false };
        expect(added.status).toBe(201);
        expect(added.body.items).toEqual([...items, map]);
        expect(await saved()).toEqual(added.body.items);
    });

    it('ticks one item and leaves the others', async () => {
        const { send, path, saved } = await withList();

        const { status } = await send('PATCH', `${path}/a`, { done: true });

        expect(status).toBe(200);
        expect(await saved()).toMatchObject([{ done: true }, { done: true }]);

        await send('PATCH', `${path}/a`, { done: false });
        expect(await saved()).toMatchObject([{ done: false }, { done: true }]);
    });

    it('unticks every item at once', async () => {
        const { send, path, saved } = await withList();

        const { status } = await send('PATCH', path, { done: false });

        expect(status).toBe(200);
        expect(await saved()).toMatchObject([{ done: false }, { done: false }]);
    });

    it('removes one item', async () => {
        const { send, items, path, saved } = await withList();

        const { status } = await send('DELETE', `${path}/a`);

        expect(status).toBe(204);
        expect(await saved()).toEqual([items[1]]);
    });

    it.each<[string, string, object | undefined]>([
        ['POST', 'no-such-list/items', { text: 'Map' }],
        ['PATCH', 'no-such-list/items', { done: false }],
        ['PATCH', 'no-such-list/items/a', { done: true }],
        ['DELETE', 'no-such-list/items/a', undefined],
    ])('answers %s /checklists/%s with 404', async (method, rest, body) => {
        const { send } = await withList();

        expect(await send(method, `/checklists/${rest}`, body)).toEqual({
            status: 404,
            body: { error: 'No such item' },
        });
    });

    it.each<[string, object | undefined]>([
        ['PATCH', { done: true }],
        ['DELETE', undefined],
    ])('answers %s for an item the list does not have with 404', async (method, body) => {
        const { send, items, path, saved } = await withList();

        expect(await send(method, `${path}/z`, body)).toEqual({ status: 404, body: { error: 'No such item' } });
        expect(await saved()).toEqual(items);
    });

    it.each<[string, string, object, string]>([
        ['POST', '', { text: '   ' }, 'text: '],
        ['POST', '', { text: 'Map', done: true }, 'body: '],
        ['PATCH', '', { done: 'no' }, 'done: '],
        ['PATCH', '/a', {}, 'done: '],
        ['PATCH', '/a', { done: true, text: 'Other' }, 'body: '],
    ])('refuses %s items%s with %j', async (method, item, body, field) => {
        const { send, items, path, saved } = await withList();

        const answer = await send<{ error: string }>(method, `${path}${item}`, body);

        expect(answer.status).toBe(400);
        expect(answer.body.error.startsWith(field), answer.body.error).toBe(true);
        expect(await saved()).toEqual(items);
    });

    it('takes no more than 200 items', async () => {
        const { send, add } = client();
        const items = Array.from({ length: 200 }, (_, index) => ({ id: `${index}`, text: 'Item', done: false }));
        const id = await add('checklists', { name: 'Full', items });

        const answer = await send<{ error: string }>('POST', `/checklists/${id}/items`, { text: 'One more' });

        expect(answer.status).toBe(400);
        expect(answer.body.error).toMatch(/^items: /);
        expect((await send<List[]>('GET', '/checklists')).body[0].items).toHaveLength(200);
    });
});

describe('cross-origin protection', () => {
    const note = JSON.stringify({ title: 'Safe', body: '', pinned: false });

    it('refuses a mutating request from another origin and changes nothing', async () => {
        const app = createApp(memoryStore());
        const res = await app.request('http://localhost:4310/api/notes', {
            method: 'POST',
            headers: { host: 'localhost:4310', origin: 'https://evil.example', 'content-type': 'application/json' },
            body: note,
        });

        expect(res.status).toBe(403);
        expect(await res.json()).toEqual({ error: 'Cross-origin request refused' });
        const list = await app.request('http://localhost:4310/api/notes');
        expect(await list.json()).toEqual([]);
    });

    it.each([
        ['PUT', '/settings'],
        ['PATCH', '/notes/any'],
        ['DELETE', '/data'],
    ])('refuses %s from another origin', async (method, path) => {
        const res = await createApp(memoryStore()).request(`http://localhost:4310/api${path}`, {
            method,
            headers: { host: 'localhost:4310', origin: 'https://evil.example' },
        });

        expect(res.status).toBe(403);
    });

    it('refuses a mutating request with a malformed Origin header', async () => {
        const app = createApp(memoryStore());
        const res = await app.request('http://localhost:4310/api/notes', {
            method: 'POST',
            headers: { host: 'localhost:4310', origin: 'not-a-valid-origin', 'content-type': 'application/json' },
            body: note,
        });

        expect(res.status).toBe(403);
    });

    it('accepts a mutating request with a matching Origin host or no Origin header', async () => {
        const app = createApp(memoryStore());
        const sameOrigin = await app.request('http://localhost:4310/api/notes', {
            method: 'POST',
            headers: { host: 'localhost:4310', origin: 'http://localhost:4310', 'content-type': 'application/json' },
            body: note,
        });
        const noOrigin = await app.request('http://localhost:4310/api/notes', {
            method: 'POST',
            headers: { host: 'localhost:4310', 'content-type': 'application/json' },
            body: note,
        });

        expect(sameOrigin.status).toBe(201);
        expect(noOrigin.status).toBe(201);
    });

    it('still allows read requests with another Origin header', async () => {
        const app = createApp(memoryStore());
        const res = await app.request('http://localhost:4310/api/notes', {
            headers: { host: 'localhost:4310', origin: 'https://other.example' },
        });

        expect(res.status).toBe(200);
    });
});

describe('recurring payment and checklist item integrity', () => {
    /**
     * Makes two accounts, a recurring payment and what the tests of this group need.
     * @returns The client and the ids.
     */
    const setupBill = async () => {
        const api = client();
        const accountId = await api.add('accounts', { name: 'Bank', type: 'bank', opening: 100_000 });
        const cashId = await api.add('accounts', { name: 'Cash', type: 'cash', opening: 0 });
        const recurringId = await api.add('recurring', {
            name: 'Rent',
            kind: 'expense',
            amount: 15_000,
            accountId,
            category: 'rent',
            every: 'monthly',
            start: '2026-01-05',
        });
        return { ...api, accountId, cashId, recurringId };
    };

    it.each<[string, (ids: { accountId: string; cashId: string; recurringId: string }) => object, string]>([
        [
            'recurringId without due',
            ({ accountId, recurringId }) => ({
                date: '2026-01-05',
                kind: 'expense',
                amount: 15_000,
                accountId,
                category: 'rent',
                note: '',
                recurringId,
            }),
            'due:',
        ],
        [
            'due without recurringId',
            ({ accountId }) => ({
                date: '2026-01-05',
                kind: 'expense',
                amount: 15_000,
                accountId,
                category: 'rent',
                note: '',
                due: '2026-01-05',
            }),
            'recurringId:',
        ],
        [
            'unknown recurringId',
            ({ accountId }) => ({
                date: '2026-01-05',
                kind: 'expense',
                amount: 15_000,
                accountId,
                category: 'rent',
                note: '',
                recurringId: 'missing-bill',
                due: '2026-01-05',
            }),
            'recurringId:',
        ],
        [
            'transfer paying a bill',
            ({ accountId, cashId, recurringId }) => ({
                date: '2026-01-05',
                kind: 'transfer',
                amount: 15_000,
                accountId,
                toAccountId: cashId,
                category: 'rent',
                note: '',
                recurringId,
                due: '2026-01-05',
            }),
            'kind:',
        ],
        [
            'income paying an expense bill',
            ({ accountId, recurringId }) => ({
                date: '2026-01-05',
                kind: 'income',
                amount: 15_000,
                accountId,
                category: 'rent',
                note: '',
                recurringId,
                due: '2026-01-05',
            }),
            'kind:',
        ],
        [
            'due date the bill does not fall on',
            ({ accountId, recurringId }) => ({
                date: '2026-01-06',
                kind: 'expense',
                amount: 15_000,
                accountId,
                category: 'rent',
                note: '',
                recurringId,
                due: '2026-01-06',
            }),
            'due:',
        ],
    ])('refuses %s', async (_, makeBody, prefix) => {
        const ids = await setupBill();
        const res = await ids.send<{ error: string }>('POST', '/transactions', makeBody(ids));

        expect(res.status).toBe(400);
        expect(res.body.error.startsWith(prefix), res.body.error).toBe(true);
    });

    it('allows editing the note of an old payment even after its recurring bill is deleted', async () => {
        const { send, add, accountId, recurringId } = await setupBill();
        const txId = await add('transactions', {
            date: '2026-01-05',
            kind: 'expense',
            amount: 15_000,
            accountId,
            category: 'rent',
            note: 'January rent',
            recurringId,
            due: '2026-01-05',
        });

        expect((await send('DELETE', `/recurring/${recurringId}`)).status).toBe(204);
        const patched = await send<{ note: string }>('PATCH', `/transactions/${txId}`, { note: 'Paid on time' });
        expect(patched.status).toBe(200);
        expect(patched.body.note).toBe('Paid on time');
    });

    it.each([
        ['a transfer', (cashId: string) => ({ kind: 'transfer', toAccountId: cashId })],
        ['income', () => ({ kind: 'income' })],
    ])('refuses to turn the payment of a bill into %s', async (_, change) => {
        const { send, add, accountId, cashId, recurringId } = await setupBill();
        const payment = { accountId, category: 'rent', note: '', recurringId, date: '2026-01-05', due: '2026-01-05' };
        const id = await add('transactions', { ...payment, kind: 'expense', amount: 15_000 });

        const refused = await send<{ error: string }>('PATCH', `/transactions/${id}`, change(cashId));

        expect(refused.status).toBe(400);
        expect(refused.body.error).toMatch(/^kind: /);
    });

    it('lets a bill be paid with another amount', async () => {
        const { send, add, accountId, recurringId } = await setupBill();
        const payment = { accountId, category: 'rent', note: '', recurringId, date: '2026-01-05', due: '2026-01-05' };
        await add('transactions', { ...payment, kind: 'expense', amount: 9_000 });

        expect((await send('GET', '/summary/month?month=2026-01')).body).toMatchObject({ stillToPay: 0 });
    });

    it('refuses a checklist with duplicate item ids', async () => {
        const { send } = client();
        const res = await send<{ error: string }>('POST', '/checklists', {
            name: 'Pack',
            items: [
                { id: 'dup', text: 'Tent', done: false },
                { id: 'dup', text: 'Torch', done: false },
            ],
        });

        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/unique ids/);
    });
});
