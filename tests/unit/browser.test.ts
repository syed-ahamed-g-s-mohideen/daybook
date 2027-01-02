import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDevice, SESSION } from './helpers';
import { ACCOUNTS_KEY } from '../../server/accounts';
import { digest } from '../../server/auth';

const KEY = 'daybook:default';
const local = new Map<string, string>();
let device: ReturnType<typeof fakeDevice>;

beforeEach(async () => {
    local.clear();
    device = fakeDevice();
    // The Admin is signed in, so that each test is about the data.
    const admin = { id: 1, username: 'Admin', email: 'admin@example.com', salt: '', hash: '' };
    const sessions = { [await digest(SESSION)]: { account: 1, expires: Number.MAX_SAFE_INTEGER } };
    device.saved.set(ACCOUNTS_KEY, JSON.stringify({ accounts: [admin], sessions }));
    local.set('daybook:session', SESSION);
    vi.resetModules();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 0, 15, 12));
    vi.stubGlobal('indexedDB', device.indexedDB);
    vi.stubGlobal('navigator', device.navigator);
    vi.stubGlobal('localStorage', {
        /**
         * Reads the old storage of the page.
         * @param key - Entry name.
         * @returns Its text, or null.
         */
        getItem: (key: string) => local.get(key) ?? null,
        /**
         * Writes an entry of the old storage.
         * @param key - Entry name.
         * @param value - Its text.
         */
        setItem: (key: string, value: string) => {
            local.set(key, value);
        },
        /**
         * Removes an entry of the old storage.
         * @param key - Entry name.
         */
        removeItem: (key: string) => {
            local.delete(key);
        },
    });
});
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

/**
 * Imports the transport afresh, which is what opening the page again does.
 * @returns Sends a request and reads the answer.
 */
const openPage = async () => {
    vi.resetModules();
    const { send } = await import('../../server/browser');

    return async (path: string, init?: RequestInit) => {
        const response = await send(path, init);
        return { status: response.status, body: response.status === 204 ? undefined : await response.json() };
    };
};

describe('the demo transport', () => {
    it('answers requests in the page and keeps the data on the device', async () => {
        const send = await openPage();

        const added = await send('/api/notes', {
            method: 'POST',
            body: JSON.stringify({ title: 'Offline', body: '', pinned: false }),
        });

        expect(added.status).toBe(201);
        expect(JSON.parse(device.saved.get(KEY)!).notes).toContainEqual(added.body);
        expect((await send('/api/notes')).body).toContainEqual(added.body);
    });

    it('shows the sample on a first visit, dated that day and kept', async () => {
        const send = await openPage();
        const { body } = await send('/api/todos');

        vi.setSystemTime(new Date(2026, 1, 20, 12));
        const later = await openPage();

        expect(body).toContainEqual(expect.objectContaining({ title: 'Renew the bike insurance', due: '2026-01-15' }));
        expect((await later('/api/todos')).body).toEqual(body);
    });

    it('moves what an earlier visit left in localStorage, and keeps no copy there', async () => {
        const note = { id: 'mine', title: 'Mine', body: '', pinned: false };
        local.set(KEY, JSON.stringify({ notes: [note] }));
        const send = await openPage();

        expect((await send('/api/notes')).body).toEqual([note]);
        expect((await send('/api/todos')).body).toEqual([]);
        expect([...local.keys()]).toEqual(['daybook:session']);
        expect(JSON.parse(device.saved.get(KEY)!).notes).toEqual([note]);
    });

    it('keeps what two tabs add at the same moment', async () => {
        const tabs = [await openPage(), await openPage()];
        const titles = ['One', 'Two', 'Three', 'Four'];

        await Promise.all(
            titles.map((title, index) =>
                tabs[index % 2]('/api/notes', {
                    method: 'POST',
                    body: JSON.stringify({ title, body: '', pinned: false }),
                }),
            ),
        );

        const { body } = await tabs[0]('/api/notes');
        expect((body as { title: string }[]).map((note) => note.title)).toEqual(expect.arrayContaining(titles));
    });

    it('saves nothing for a request that does not touch the data', async () => {
        const send = await openPage();

        expect((await send('/api/openapi.json')).status).toBe(200);
        expect([...device.saved.keys()]).toEqual([ACCOUNTS_KEY]);
    });

    it.each(['open', 'write'] as const)('says so when the database refuses to %s', async (step) => {
        device.fails[step] = true;
        const send = await openPage();

        expect(await send('/api/todos')).toEqual({
            status: 500,
            body: {
                error: 'The data on this device cannot be used. Reload the page or check that this site may store data.',
            },
        });
    });

    it('recovers on a later request after opening fails once', async () => {
        device.fails.open = true;
        const send = await openPage();

        expect((await send('/api/todos')).status).toBe(500);

        device.fails.open = false;
        expect((await send('/api/todos')).status).toBe(200);
        expect(device.counts().opens).toBe(2);
    });

    it('reopens once when a closed connection throws InvalidStateError', async () => {
        const send = await openPage();
        expect((await send('/api/todos')).status).toBe(200);

        device.fails.closedOnce = true;
        expect((await send('/api/todos')).status).toBe(200);
        expect(device.counts().opens).toBe(2);
    });

    it('does not retry unexpected transaction errors', async () => {
        const send = await openPage();
        expect((await send('/api/todos')).status).toBe(200);

        device.fails.transaction = true;
        expect((await send('/api/todos')).status).toBe(500);
        expect(device.counts().opens).toBe(1);
    });

    it('reopens after onclose or onversionchange clears the connection', async () => {
        const send = await openPage();
        expect((await send('/api/todos')).status).toBe(200);

        device.triggerClose();
        expect((await send('/api/todos')).status).toBe(200);
        expect(device.counts().opens).toBe(2);

        device.triggerVersionChange();
        expect(device.counts().closes).toBe(1);
        expect((await send('/api/todos')).status).toBe(200);
        expect(device.counts().opens).toBe(3);
    });

    it('stays empty once everything is deleted', async () => {
        const send = await openPage();
        await send('/api/todos');

        await send('/api/data', { method: 'DELETE' });
        const later = await openPage();

        expect((await later('/api/todos')).body).toEqual([]);
        expect((await later('/api/notes')).body).toEqual([]);
    });

    it('signs a new account in and gives it an empty book of its own', async () => {
        const send = await openPage();
        const account = { username: 'Reader', email: 'reader@example.com', password: 'Passw0rd!' };

        await send('/api/notes', { method: 'POST', body: JSON.stringify({ title: 'Mine', body: '', pinned: false }) });
        const added = await send('/api/auth/signup', { method: 'POST', body: JSON.stringify(account) });

        expect(added).toEqual({
            status: 201,
            body: {
                username: 'Reader',
                isOwner: false,
                recoveryCode: expect.stringMatching(/^(\w{4}-){3}\w{4}$/) as string,
            },
        });
        expect((await send('/api/auth/me')).body).toEqual({ username: 'Reader', isOwner: false });
        expect((await send('/api/notes')).body).toEqual([]);
        expect((await send('/api/todos')).body).toEqual([]);

        expect((await send('/api/auth/logout', { method: 'POST' })).status).toBe(204);
        expect(local.has('daybook:session')).toBe(false);
        expect((await send('/api/notes')).status).toBe(401);
    });

    it('keeps separate workspaces isolated and starts new ones empty', async () => {
        const send = await openPage();
        expect(((await send('/api/todos')).body as unknown[]).length).toBeGreaterThan(0);

        const headers = { 'X-Workspace': 'work' };
        expect((await send('/api/todos', { headers })).body).toEqual([]);

        const added = await send('/api/notes', {
            method: 'POST',
            headers,
            body: JSON.stringify({ title: 'Work only', body: '', pinned: false }),
        });
        expect(added.status).toBe(201);
        expect((await send('/api/notes', { headers })).body).toEqual([added.body]);
        expect((await send('/api/notes')).body).not.toContainEqual(added.body);
    });
});
