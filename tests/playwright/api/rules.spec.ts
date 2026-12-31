import { once } from 'node:events';
import { request } from 'node:http';
import { verifyContract } from '@pw/utils/contract';
import { TODAY } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';

const bank = { name: 'Bank', type: 'bank', opening: 100_000 };
const card = { name: 'Card', type: 'card', opening: -25_000 };
const spend = { date: TODAY, kind: 'expense', amount: 5_000, category: 'food', note: '' };
const rent = { name: 'Rent', kind: 'expense', amount: 100, category: 'rent', every: 'monthly', start: TODAY };

// Test Description: an event cannot end before it starts, when added or changed.
test('an event cannot end before it starts', { tag: '@regression' }, async ({ api }) => {
    const event = { title: 'Course', start: TODAY, repeat: 'weekly' };
    await api.verifyCall('POST', '/api/events', 400, { ...event, end: '2026-06-09' });

    const { id } = await api.add('events', event);
    await api.verifyCall('PATCH', `/api/events/${id}`, 400, { end: '2026-06-09' });
    await api.verifyCall('PATCH', `/api/events/${id}`, 200, { end: TODAY });
});

// Test Description: payments must name a real account, and a recurring one cannot end early.
test('payments are refused without a real account', { tag: '@regression' }, async ({ api }) => {
    await api.verifyCall('POST', '/api/transactions', 400, { ...spend, accountId: 'ghost' });
    await api.verifyCall('POST', '/api/recurring', 400, { ...rent, accountId: 'ghost' });

    const { id: accountId } = await api.add('accounts', bank);
    await api.verifyCall('POST', '/api/recurring', 400, { ...rent, accountId, end: '2026-06-09' });
});

// Test Description: another workspace's account cannot be paid from.
test("another workspace's account cannot be used", { tag: '@regression' }, async ({ api, otherApi }) => {
    const theirs = await otherApi.add('accounts', bank);

    const answer = await api.verifyCall('POST', '/api/transactions', 400, { ...spend, accountId: theirs.id });

    expect(answer).toEqual({ error: 'accountId: no such account' });
    expect((await otherApi.list('accounts'))[0].balance).toBe(100_000);
});

// Test Description: only a transfer names a second account, which must be different and real.
test('a transfer needs two different accounts', { tag: '@regression' }, async ({ api }) => {
    const { id: from } = await api.add('accounts', bank);
    const { id: to } = await api.add('accounts', card);
    const transfer = { ...spend, kind: 'transfer', accountId: from };

    await api.verifyCall('POST', '/api/transactions', 400, transfer);
    await api.verifyCall('POST', '/api/transactions', 400, { ...transfer, toAccountId: from });
    await api.verifyCall('POST', '/api/transactions', 400, { ...transfer, toAccountId: 'ghost' });
    await api.verifyCall('POST', '/api/transactions', 400, { ...spend, accountId: from, toAccountId: to });
});

// Test Description: balances follow spending, a transfer, a corrected amount and a removal.
test('balances follow every change to the payments', { tag: '@smoke' }, async ({ api }) => {
    const { id: from } = await api.add('accounts', bank);
    const { id: to } = await api.add('accounts', card);
    /**
     * Reads what every account holds.
     * @returns The balances in the order of the accounts.
     */
    const balances = async () => (await api.list('accounts')).map((account) => account.balance);

    await api.add('transactions', { ...spend, accountId: to });
    expect(await balances()).toEqual([100_000, -30_000]);

    const paid = { ...spend, kind: 'transfer', amount: 30_000, accountId: from, toAccountId: to };
    const { id } = await api.add('transactions', paid);
    expect(await balances()).toEqual([70_000, 0]);

    await api.verifyCall('PATCH', `/api/transactions/${id}`, 200, { amount: 10_000 });
    expect(await balances()).toEqual([90_000, -20_000]);

    await api.verifyCall('DELETE', `/api/transactions/${id}`, 204);
    expect(await balances()).toEqual([100_000, -30_000]);
});

// Test Description: one due date is paid once. A second payment of it is refused and takes no money,
// while the same payment can still be edited and the next date paid.
test('a due date cannot be paid twice', { tag: '@regression' }, async ({ api }) => {
    const { id: accountId } = await api.add('accounts', bank);
    const { id: recurringId } = await api.add('recurring', { ...rent, accountId });
    const payment = { ...spend, accountId, recurringId, due: TODAY };
    const { id } = await api.add('transactions', payment);

    const answer = await api.verifyCall('POST', '/api/transactions', 400, payment);
    expect(answer).toEqual({ error: 'due: is already paid' });
    expect((await api.list('accounts'))[0].balance).toBe(95_000);

    await api.verifyCall('PATCH', `/api/transactions/${id}`, 200, { amount: 6_000 });
    await api.add('transactions', { ...payment, due: '2026-07-10' });
    expect(await api.list('transactions')).toHaveLength(2);
});

// Test Description: turning a transfer into spending has to drop its second account.
test('a transfer can be changed into an expense', { tag: '@regression' }, async ({ api }) => {
    const { id: from } = await api.add('accounts', bank);
    const { id: to } = await api.add('accounts', card);
    const transfer = { ...spend, kind: 'transfer', accountId: from, toAccountId: to };
    const { id } = await api.add('transactions', transfer);

    await api.verifyCall('PATCH', `/api/transactions/${id}`, 400, { kind: 'expense' });
    await api.verifyCall('PATCH', `/api/transactions/${id}`, 200, { kind: 'expense', toAccountId: null });

    expect((await api.list('accounts')).map((account) => account.balance)).toEqual([95_000, -25_000]);
});

// Test Description: an account with payments of any sort cannot be removed until they are gone.
test('an account in use cannot be removed', { tag: '@regression' }, async ({ api }) => {
    const { id: from } = await api.add('accounts', bank);
    const { id: to } = await api.add('accounts', card);
    const transfer = await api.add('transactions', { ...spend, kind: 'transfer', accountId: from, toAccountId: to });

    await api.verifyCall('DELETE', `/api/accounts/${from}`, 409);
    await api.verifyCall('DELETE', `/api/accounts/${to}`, 409);
    await api.verifyCall('DELETE', `/api/transactions/${transfer.id}`, 204);

    const recurring = await api.add('recurring', { ...rent, accountId: from });
    await api.verifyCall('DELETE', `/api/accounts/${from}`, 409);
    await api.verifyCall('DELETE', `/api/recurring/${recurring.id}`, 204);

    await api.verifyCall('DELETE', `/api/accounts/${from}`, 204);
    await api.verifyCall('DELETE', `/api/accounts/${to}`, 204);
    expect(await api.list('accounts')).toEqual([]);
});

// Test Description: sending null takes an optional field away.
test('a null removes an optional field', { tag: '@regression' }, async ({ api }) => {
    const todo = await api.add('todos', { title: 'Post the form', priority: 'low', done: false, due: TODAY });
    await api.verifyCall('PATCH', `/api/todos/${todo.id}`, 200, { due: null });

    expect((await api.list('todos'))[0]).not.toHaveProperty('due');
});

// Test Description: a write that lands while another body is still uploading is not overwritten.
test('a slow upload does not lose another write', { tag: '@regression' }, async ({ api, workspace, baseURL }) => {
    const body = JSON.stringify({ title: 'Slow', body: '', pinned: false });
    const headers = {
        cookie: `workspace=${workspace}`,
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(body),
        // The server answers "continue" as it starts on the request, before the body is sent.
        expect: '100-continue',
    };
    const slow = request(`${baseURL}/api/notes`, { method: 'POST', headers });
    const answered = new Promise<{ status: number; type?: string; text: string }>((resolve, reject) => {
        slow.on('error', reject);
        slow.on('response', (response) => {
            let text = '';
            response.on('data', (chunk) => (text += chunk));
            response.on('end', () =>
                resolve({ status: response.statusCode!, type: response.headers['content-type'], text }),
            );
        });
    });
    await once(slow, 'continue');
    slow.write(body.slice(0, 1));

    await api.add('notes', { title: 'Fast', body: '', pinned: false });
    slow.end(body.slice(1));
    const { status, type, text } = await answered;

    expect(status).toBe(201);
    verifyContract('POST', '/api/notes', status, type, text);
    expect((await api.list('notes')).map((note) => note.title)).toEqual(['Fast', 'Slow']);
});
