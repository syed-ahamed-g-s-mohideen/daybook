import type { Api } from '@pw/utils/api';
import { TODAY } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';

const note = { title: 'Note', body: '', pinned: false };
const todo = { title: 'Task', priority: 'low', done: false };
const list = { name: 'List', items: [] };
const event = { title: 'Event', start: TODAY, repeat: 'none' };
const account = { name: 'Account', type: 'cash', opening: 0 };
const payment = { date: TODAY, kind: 'expense', amount: 100, category: 'food', note: '' };
const recurring = { name: 'Bill', kind: 'expense', amount: 100, category: 'rent', every: 'monthly', start: TODAY };

/**
 * Builds checklist items.
 * @param count - How many.
 * @returns Items with different ids.
 */
const items = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `i${i}`, text: 'x', done: false }));

// Payments also need a real account.
/**
 * Sends a body after adding the account that it needs.
 * @param api - The API of the workspace.
 * @param collection - Name of the collection.
 * @param body - Fields to send besides the account.
 * @returns The status and body of the answer.
 */
const withAccount = async (api: Api, collection: string, body: Record<string, unknown>) => {
    if (collection !== 'transactions' && collection !== 'recurring') return body;
    return { accountId: (await api.add('accounts', account)).id, ...body };
};

const REFUSED: [what: string, collection: string, body: Record<string, unknown>, field: string][] = [
    ['a title of spaces', 'notes', { ...note, title: '   ' }, 'title'],
    ['a title of 121 characters', 'notes', { ...note, title: 'a'.repeat(121) }, 'title'],
    ['a text of 10001 characters', 'notes', { ...note, body: 'a'.repeat(10_001) }, 'body'],
    ['a pin that is text', 'notes', { ...note, pinned: 'yes' }, 'pinned'],
    ['a due date written day first', 'todos', { ...todo, due: '10/06/2026' }, 'due'],
    ['a priority that does not exist', 'todos', { ...todo, priority: 'urgent' }, 'priority'],
    ['201 checklist items', 'checklists', { ...list, items: items(201) }, 'items'],
    ['a checklist item without text', 'checklists', { ...list, items: [{ id: 'i', text: '', done: false }] }, 'items'],
    ['30 February', 'events', { ...event, start: '2026-02-30' }, 'start'],
    ['29 February outside a leap year', 'events', { ...event, start: '2027-02-29' }, 'start'],
    ['an hour of one digit', 'events', { ...event, time: '9:30' }, 'time'],
    ['24:00', 'events', { ...event, time: '24:00' }, 'time'],
    ['minute 60', 'events', { ...event, time: '12:60' }, 'time'],
    ['an hourly repeat', 'events', { ...event, repeat: 'hourly' }, 'repeat'],
    ['an unknown account type', 'accounts', { ...account, type: 'crypto' }, 'type'],
    ['a fraction of a paisa', 'accounts', { ...account, opening: 10.5 }, 'opening'],
    ['an amount sent as text', 'accounts', { ...account, opening: '100' }, 'opening'],
    ['a zero amount', 'transactions', { ...payment, amount: 0 }, 'amount'],
    ['a negative amount', 'transactions', { ...payment, amount: -5 }, 'amount'],
    ['an amount over the limit', 'transactions', { ...payment, amount: 1_000_000_000_001 }, 'amount'],
    ['a blank category', 'transactions', { ...payment, category: '   ' }, 'category'],
    ['a category of 41 characters', 'transactions', { ...payment, category: 'a'.repeat(41) }, 'category'],
    ['a note of 201 characters', 'transactions', { ...payment, note: 'a'.repeat(201) }, 'note'],
    ['a recurring transfer', 'recurring', { ...recurring, kind: 'transfer' }, 'kind'],
    ['a daily payment', 'recurring', { ...recurring, every: 'daily' }, 'every'],
];

for (const [what, collection, body, field] of REFUSED) {
    // Test Description: the refusal names the field that is wrong and nothing is saved.
    test(`refuses ${what}`, { tag: '@regression' }, async ({ api }) => {
        const sent = await withAccount(api, collection, body);
        const answer = await api.verifyCall<{ error: string }>('POST', `/api/${collection}`, 400, sent);

        expect(answer.error).toMatch(new RegExp(`^${field}[.:]`));
        expect(await api.list(collection)).toHaveLength(0);
    });
}

const ACCEPTED: [what: string, collection: string, body: Record<string, unknown>][] = [
    ['a title of 120 characters', 'notes', { ...note, title: 'a'.repeat(120) }],
    ['a text of 10000 characters', 'notes', { ...note, body: 'a'.repeat(10_000) }],
    ['200 checklist items', 'checklists', { ...list, items: items(200) }],
    ['a leap day', 'events', { ...event, start: '2028-02-29' }],
    ['midnight', 'events', { ...event, time: '00:00' }],
    ['one minute to midnight', 'events', { ...event, time: '23:59' }],
    ['a debt as the opening balance', 'accounts', { ...account, opening: -250_000 }],
    ['the smallest amount', 'transactions', { ...payment, amount: 1 }],
    ['the largest amount', 'transactions', { ...payment, amount: 1_000_000_000_000 }],
    ['a custom category', 'transactions', { ...payment, category: 'Pets' }],
];

for (const [what, collection, body] of ACCEPTED) {
    // Test Description: a value on the edge of a rule is saved as sent.
    test(`accepts ${what}`, { tag: '@regression' }, async ({ api }) => {
        const sent = await withAccount(api, collection, body);

        expect(await api.add(collection, sent)).toMatchObject(sent);
    });
}

// Test Description: spaces around a title are trimmed before saving.
test('a title is trimmed', { tag: '@regression' }, async ({ api }) => {
    const saved = await api.add('notes', { ...note, title: '  Padded  ' });

    expect(saved.title).toBe('Padded');
});

const BROKEN: [method: string, url: string, body: string][] = [
    ['POST', '/api/notes', '{'],
    ['PATCH', '/api/notes/any', '{"title":'],
    ['PUT', '/api/settings', 'currency=USD'],
];

for (const [method, url, body] of BROKEN) {
    // Test Description: text that is not JSON is a 400, not a server error.
    test(`${method} refuses a body that is not JSON`, { tag: '@regression' }, async ({ api }) => {
        const headers = { 'Content-Type': 'application/json' };

        // A Buffer is sent as it is; a string would be encoded into valid JSON.
        const answer = await api.verifyCall(method, url, 400, Buffer.from(body), headers);
        expect(answer).toEqual({ error: 'body: is not JSON' });
    });
}
