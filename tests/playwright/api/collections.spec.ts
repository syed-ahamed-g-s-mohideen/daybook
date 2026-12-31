import type { Api } from '@pw/utils/api';
import { TODAY } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';

type Case = { collection: string; item: (accountId: string) => Record<string, unknown>; change: object; wrong: object };

const CASES: Case[] = [
    {
        collection: 'notes',
        /**
         * Builds a note.
         * @returns The note to add.
         */
        item: () => ({ title: 'Gift ideas', body: 'A scarf', pinned: false }),
        change: { pinned: true },
        wrong: { title: '   ' },
    },
    {
        collection: 'todos',
        /**
         * Builds a task.
         * @returns The task to add.
         */
        item: () => ({ title: 'File the return', priority: 'normal', done: false }),
        change: { done: true },
        wrong: { priority: 'urgent' },
    },
    {
        collection: 'checklists',
        /**
         * Builds a checklist.
         * @returns The checklist to add.
         */
        item: () => ({ name: 'Trip', items: [] }),
        change: { items: [{ id: 'i1', text: 'Tickets', done: false }] },
        wrong: { items: [{ id: 'i1', text: '', done: false }] },
    },
    {
        collection: 'events',
        /**
         * Builds an event.
         * @returns The event to add.
         */
        item: () => ({ title: 'Review', start: TODAY, repeat: 'none' }),
        change: { time: '14:00' },
        wrong: { time: '24:00' },
    },
    {
        collection: 'accounts',
        /**
         * Builds an account.
         * @returns The account to add.
         */
        item: () => ({ name: 'Wallet', type: 'cash', opening: 0 }),
        change: { name: 'Purse' },
        wrong: { opening: 10.5 },
    },
    {
        collection: 'transactions',
        /**
         * Builds a purchase.
         * @param accountId - Account that pays.
         * @returns The transaction to add.
         */
        item: (accountId) => ({ date: TODAY, kind: 'expense', amount: 100, accountId, category: 'food', note: '' }),
        change: { amount: 250 },
        wrong: { amount: 0 },
    },
    {
        collection: 'recurring',
        /**
         * Builds a recurring payment.
         * @param accountId - Account that pays.
         * @returns The payment to add.
         */
        item: (accountId) => ({
            name: 'Gym',
            kind: 'expense',
            amount: 100,
            accountId,
            category: 'health',
            every: 'monthly',
            start: TODAY,
        }),
        change: { amount: 200 },
        wrong: { start: '2026-02-30' },
    },
];

/**
 * Adds a bank account.
 * @param api - The API of the workspace.
 * @returns Its id.
 */
const newAccount = async (api: Api) => (await api.add('accounts', { name: 'Bank', type: 'bank', opening: 0 })).id;

for (const { collection, item, change, wrong } of CASES) {
    test.describe(collection, () => {
        // Test Description: an item is saved as sent and listed last, one field is changed, and removing it
        // leaves the list as it was.
        test(`${collection}: add, list, change and remove`, { tag: '@smoke' }, async ({ api }) => {
            const sent = item(await newAccount(api));
            const before = await api.list(collection);
            const saved = await api.add(collection, sent);
            expect(saved).toMatchObject(sent);

            const listed = await api.list(collection);
            expect(listed).toHaveLength(before.length + 1);
            expect(listed.at(-1)).toMatchObject(saved);

            const changed = await api.verifyCall('PATCH', `/api/${collection}/${saved.id}`, 200, change);
            expect(changed).toEqual({ ...saved, ...change });

            await api.verifyCall('DELETE', `/api/${collection}/${saved.id}`, 204);
            expect(await api.list(collection)).toEqual(before);
        });

        // Test Description: a refused change, a client id or an unknown field leaves the data as it was.
        test(`${collection}: a refused write changes nothing`, { tag: '@regression' }, async ({ api }) => {
            const sent = item(await newAccount(api));
            const url = `/api/${collection}`;
            const saved = await api.add(collection, sent);
            const before = await api.list(collection);

            await api.verifyCall('POST', url, 400, {});
            await api.verifyCall('POST', url, 400, { ...sent, extra: true });
            await api.verifyCall('POST', url, 400, { ...sent, id: 'mine' });
            await api.verifyCall('PATCH', `${url}/${saved.id}`, 400, wrong);
            await api.verifyCall('PATCH', `${url}/${saved.id}`, 400, { id: 'other' });

            expect(await api.list(collection)).toEqual(before);
        });

        // Test Description: an id that does not exist is a 404, whether it is changed or removed.
        test(`${collection}: answers 404 for an unknown id`, { tag: '@regression' }, async ({ api }) => {
            await api.verifyCall('PATCH', `/api/${collection}/nothing`, 404, change);
            await api.verifyCall('DELETE', `/api/${collection}/nothing`, 404);
        });
    });
}
