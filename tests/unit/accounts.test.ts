import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { memoryAccounts, type Accounts } from '../../server/accounts';
import { createApp } from '../../server/app';
import { digest, storageName } from '../../server/auth';
import { sqliteAccounts } from '../../server/sqliteAccounts';
import { memoryStore } from '../../server/store';
import { OWNER, PASSWORD_RULES, signupInput } from '../../shared/account';
import { tempFolder } from './helpers';

const folder = tempFolder();
let files = 0;

afterAll(() => {
    vi.useRealTimers();
    // SQLite may still hold a file on Windows; the system's temporary folder is cleared later.
    try {
        folder.remove();
    } catch {
        /* left for the system */
    }
});

const READER = { username: 'Reader', email: 'reader@example.com', password: 'Passw0rd!' };
const ADMIN = { username: OWNER.username, password: OWNER.password };

/**
 * Makes an app and a browser of its own, which keeps its cookie.
 * @param app - The app to call.
 * @returns The sender.
 */
const visitor = (app: ReturnType<typeof createApp>) => {
    let cookie = '';
    /**
     * Sends one request.
     * @param method - HTTP method.
     * @param path - Address below /api.
     * @param body - A value to send as JSON.
     * @param headers - More headers.
     * @returns The status, the parsed body and the cookie that was set.
     */
    return async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
        const response = await app.request(`/api${path}`, {
            method,
            headers: { ...headers, ...(cookie && { cookie }) },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        const set = response.headers.get('set-cookie');
        if (set) cookie = set.split(';')[0];
        const text = await response.text();

        return { status: response.status, body: text ? (JSON.parse(text) as unknown) : undefined, set };
    };
};

describe.each<[string, () => Accounts]>([
    ['in memory', memoryAccounts],
    ['in SQLite', () => sqliteAccounts(join(folder.path, `${++files}.db`))],
])('accounts %s', (_, make) => {
    /**
     * Makes an app and the pieces a test looks into.
     * @returns The app, its store and its accounts.
     */
    const build = () => {
        const store = memoryStore();
        const accounts = make();

        return { store, accounts, app: createApp(store, accounts) };
    };

    it('signs the Admin in, keeping only a hash of the password', async () => {
        const { app, accounts } = build();
        const send = visitor(app);

        const login = await send('POST', '/auth/login', { username: 'admin', password: OWNER.password });

        expect(login.body).toEqual({ username: 'Admin', isOwner: true });
        expect(login.set).toMatch(/^session=[0-9a-f]{64}; Max-Age=2592000; Path=\/; HttpOnly; SameSite=Strict$/);
        expect(accounts.find('username', 'Admin')!.hash).toMatch(/^[0-9a-f]{64}$/);
        expect((await send('GET', '/auth/me')).body).toEqual({ username: 'Admin', isOwner: true });
    });

    it.each([
        ['a wrong password', { username: 'Admin', password: 'admin' }],
        ['a name nobody has', { username: 'Nobody', password: 'Admin' }],
    ])('refuses %s with the same words', async (__, credentials) => {
        const { app } = build();
        const answer = await visitor(app)('POST', '/auth/login', credentials);

        expect(answer).toMatchObject({ status: 401, body: { error: 'Wrong username or password' }, set: null });
    });

    it('gives a new account an empty book that no other account can reach', async () => {
        const { app, store } = build();
        const [admin, reader] = [visitor(app), visitor(app)];
        await admin('POST', '/auth/login', ADMIN);
        await admin('POST', '/data/sample?date=2026-01-15');

        const signup = await reader('POST', '/auth/signup', READER);

        expect(signup).toMatchObject({ status: 201, body: { username: 'Reader', isOwner: false } });
        expect((await reader('GET', '/todos', undefined, { 'X-Workspace': 'default' })).body).toEqual([]);
        await reader('POST', '/notes', { title: 'Private', body: '', pinned: false });
        expect(store.read('u2_default').notes).toHaveLength(1);
        expect((await admin('GET', '/notes', undefined, { 'X-Workspace': 'u2_default' })).status).toBe(400);
        expect((await admin('GET', '/notes')).body).not.toContainEqual(expect.objectContaining({ title: 'Private' }));
    });

    it('keeps a window of one account out of the book of another that has signed in since', async () => {
        const { app, store } = build();
        const browser = visitor(app); // both windows share its cookie
        const [firstWindow, secondWindow] = [{ 'X-Account': 'Admin' }, { 'X-Account': 'Reader' }];
        await browser('POST', '/auth/login', ADMIN, firstWindow);
        expect((await browser('GET', '/notes', undefined, firstWindow)).status).toBe(200);
        await browser('POST', '/auth/signup', READER);

        const note = { title: 'For the Admin', body: '', pinned: false };
        const refused = { status: 401, body: { error: 'Sign in to open your book' } };
        expect(await browser('GET', '/notes', undefined, firstWindow)).toMatchObject(refused);
        expect(await browser('POST', '/notes', note, firstWindow)).toMatchObject(refused);
        expect(store.read('u2_default').notes).toEqual([]);

        // Signing out there does not sign the other one out.
        expect(await browser('POST', '/auth/logout', undefined, firstWindow)).toMatchObject({ status: 204, set: null });
        expect((await browser('GET', '/auth/me', undefined, secondWindow)).body).toMatchObject({ username: 'Reader' });
    });

    it('keeps the sample data to the Admin', async () => {
        const { app } = build();
        const reader = visitor(app);
        await reader('POST', '/auth/signup', READER);

        const answer = await reader('POST', '/data/sample?date=2026-01-15&replace=true');

        expect(answer).toMatchObject({ status: 403, body: { error: 'Sample data belongs to the Admin book' } });
        expect((await reader('GET', '/notes')).body).toEqual([]);
    });

    it.each([
        ['the name', { ...READER, username: 'ADMIN' }, 'username: is taken'],
        ['the email', { ...READER, email: OWNER.email.toUpperCase() }, 'email: already has an account'],
    ])('refuses a sign up that takes %s of another', async (__, account, error) => {
        const { app } = build();

        expect(await visitor(app)('POST', '/auth/signup', account)).toMatchObject({ status: 409, body: { error } });
    });

    it('signs out, and the old cookie then opens nothing', async () => {
        const { app } = build();
        const send = visitor(app);
        const login = await send('POST', '/auth/login', ADMIN);
        const cookie = login.set!.split(';')[0];

        const logout = await send('POST', '/auth/logout');

        expect(logout.status).toBe(204);
        expect(logout.set).toContain('session=; Max-Age=0');
        expect((await app.request('/api/auth/me', { headers: { cookie } })).status).toBe(401);
        expect((await visitor(app)('POST', '/auth/logout')).status).toBe(204);
    });

    it('ends a session after thirty days', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 0, 1));
        const { app } = build();
        const send = visitor(app);
        await send('POST', '/auth/login', ADMIN);

        vi.setSystemTime(new Date(2026, 0, 30));
        expect((await send('GET', '/auth/me')).status).toBe(200);
        vi.setSystemTime(new Date(2026, 1, 1));
        expect((await send('GET', '/auth/me')).status).toBe(401);
        vi.useRealTimers();
    });
});

describe('accounts', () => {
    it('asks for a session before any data', async () => {
        const app = createApp(memoryStore(), memoryAccounts());

        expect(await visitor(app)('GET', '/today?date=2026-01-15')).toMatchObject({
            status: 401,
            body: { error: 'Sign in to open your book' },
        });
    });

    it('marks the cookie secure over https', async () => {
        const app = createApp(memoryStore(), memoryAccounts());
        const response = await app.request('https://example.com/api/auth/login', {
            method: 'POST',
            body: JSON.stringify(ADMIN),
        });

        expect(response.headers.get('set-cookie')).toContain('; Secure');
    });

    it('names the books of another account with a mark no request may use', () => {
        const account = { id: 7, username: 'Reader', email: '', salt: '', hash: '' };

        expect(storageName(account, 'work')).toBe('u7_work');
        expect(storageName({ ...account, username: 'Admin' }, 'work')).toBe('work');
    });

    it('names a session by a digest, not by its token', async () => {
        expect(await digest('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    });

    it.each([
        ['short', 'Aa1!aa', ['length']],
        ['without capitals', 'passw0rd!', ['upper']],
        ['without small letters', 'PASSW0RD!', ['lower']],
        ['without numbers', 'Password!', ['number']],
        ['without symbols', 'Passw0rdd', ['symbol']],
        ['good', READER.password, []],
    ])('finds a %s password', (_, password, broken) => {
        expect(PASSWORD_RULES.filter((rule) => !rule.pattern.test(password)).map((rule) => rule.id)).toEqual(broken);
        expect(signupInput.safeParse({ ...READER, password }).success).toBe(!broken.length);
    });
});
