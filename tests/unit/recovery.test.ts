import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Accounts, memoryAccounts, storageAccounts } from '../../server/accounts';
import { createApp } from '../../server/app';
import { digestCode, newRecoveryCode } from '../../server/auth';
import { sqliteAccounts } from '../../server/sqliteAccounts';
import { memoryStore } from '../../server/store';
import { lockMinutes, OWNER, signupInput, USERNAME_RULE } from '../../shared/account';
import { quickHashes, tempFolder, visitor } from './helpers';

quickHashes();

const folder = tempFolder();
let files = 0;

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 0, 15, 9));
});

afterEach(() => vi.useRealTimers());

afterAll(() => {
    // SQLite may still hold a file on Windows; the system's temporary folder is cleared later.
    try {
        folder.remove();
    } catch {
        /* left for the system */
    }
});

const READER = { username: 'Reader', email: 'reader@example.com', password: 'Passw0rd!' };
const READER_LOGIN = { username: READER.username, password: READER.password };
const READER_ROW = { email: READER.email, salt: '', hash: '', recovery: null, kept: 0 as const };
const NEW_PASSWORD = 'An0ther-one';
const CODE = /^([0-9A-HJKMNP-TV-Z]{4}-){3}[0-9A-HJKMNP-TV-Z]{4}$/;
const WRONG = { status: 401, body: { error: 'Wrong username or password' } };
const WRONG_CODE = { status: 401, body: { error: 'Wrong username or recovery code' } };

/**
 * Lets time pass.
 * @param seconds - How much.
 * @returns The clock that the tests set.
 */
const wait = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);

/**
 * Reads the recovery code in an answer.
 * @param answer - The answer.
 * @param answer.body - What it holds.
 * @returns The code.
 */
const codeIn = ({ body }: { body: unknown }) => (body as { recoveryCode: string }).recoveryCode;

describe.each<[string, () => Accounts]>([
    ['in memory', memoryAccounts],
    ['in SQLite', () => sqliteAccounts(join(folder.path, `${++files}.db`))],
])('accounts %s', (_, make) => {
    /**
     * Makes an app where the reader has an account and the recovery code for it.
     * @returns The app, its accounts, the reader's browser and the code.
     */
    const build = async () => {
        const accounts = make();
        const app = createApp(memoryStore(), accounts);
        const reader = visitor(app);
        const code = codeIn(await reader('POST', '/auth/signup', READER));

        return { accounts, app, reader, code };
    };

    /**
     * Tries passwords one after the other.
     * @param send - The browser.
     * @param times - How often.
     * @param username - Whose book.
     */
    const guess = async (send: ReturnType<typeof visitor>, times: number, username = 'Reader') => {
        for (let time = 0; time < times; time += 1) {
            expect(await send('POST', '/auth/login', { username, password: `guess${time}` })).toMatchObject(WRONG);
        }
    };

    describe('limit on wrong passwords', () => {
        it('locks a name after five in a row, for the right password too, and opens after a minute', async () => {
            const { app } = await build();
            const send = visitor(app);
            await guess(send, 5);

            const locked = { status: 429, body: { error: 'Too many wrong tries. Try again in a minute.' }, set: null };
            expect(await send('POST', '/auth/login', READER_LOGIN)).toMatchObject({ ...locked, retryAfter: '60' });
            wait(59);
            // Capitals make no other name of it, and asking again does not make the wait longer.
            expect(await send('POST', '/auth/login', { ...READER_LOGIN, username: 'READER' })).toMatchObject({
                ...locked,
                retryAfter: '1',
            });

            wait(1);
            expect((await send('POST', '/auth/login', READER_LOGIN)).status).toBe(200);
        });

        it('doubles the wait with each wrong one after that', async () => {
            const { app } = await build();
            const send = visitor(app);
            await guess(send, 5);
            wait(60);
            await guess(send, 1);

            expect(await send('POST', '/auth/login', READER_LOGIN)).toMatchObject({
                status: 429,
                body: { error: 'Too many wrong tries. Try again in 2 minutes.' },
                retryAfter: '120',
            });
        });

        it('counts from the start after the right password, and after a day without a try', async () => {
            const { app } = await build();
            const send = visitor(app);
            await guess(send, 4);
            expect((await send('POST', '/auth/login', READER_LOGIN)).status).toBe(200);
            await guess(send, 5);

            wait(24 * 60 * 60 + 61);
            await guess(send, 5);
            expect((await send('POST', '/auth/login', READER_LOGIN)).status).toBe(429);
        });

        it('still counts yesterday when less than a day has passed', async () => {
            const { app } = await build();
            const send = visitor(app);
            await guess(send, 4);

            wait(23 * 60 * 60);
            await guess(send, 1);
            expect((await send('POST', '/auth/login', READER_LOGIN)).status).toBe(429);
        });

        it('counts guesses that are sent all at once', async () => {
            const { app } = await build();
            const answers = await Promise.all(
                Array.from({ length: 8 }, (__, time) =>
                    visitor(app)('POST', '/auth/login', { username: 'Reader', password: `guess${time}` }),
                ),
            );

            expect(answers.map(({ status }) => status).sort()).toEqual([401, 401, 401, 401, 401, 429, 429, 429]);
        });

        it('locks a name nobody has in the same way, and leaves every other name open', async () => {
            const { app } = await build();
            const send = visitor(app);
            await guess(send, 5, 'Nobody');

            expect((await send('POST', '/auth/login', { username: 'Nobody', password: 'x' })).status).toBe(429);
            expect((await send('POST', '/auth/login', READER_LOGIN)).status).toBe(200);
        });

        it('never locks the Admin, whose password is on the page', async () => {
            const { app } = await build();
            const send = visitor(app);
            await guess(send, 7, 'admin');

            const answer = await send('POST', '/auth/login', { username: 'admin', password: OWNER.password });
            expect(answer).toMatchObject({ status: 200, body: { username: 'Admin', isOwner: true } });
            expect(answer.body).not.toHaveProperty('recoveryCode');
        });
    });

    describe('forgotten password', () => {
        it('gives a code at sign up, and keeps only its digest', async () => {
            const { accounts, code } = await build();

            expect(code).toMatch(CODE);
            expect(accounts.find('username', 'Reader')).toMatchObject({ recovery: await digestCode(code), kept: 0 });
        });

        it('shows a code at each sign in until the person has written one down', async () => {
            const { app, reader, code } = await build();
            const second = codeIn(await reader('POST', '/auth/login', READER_LOGIN));
            expect(second).toMatch(CODE);
            expect(second).not.toBe(code);

            expect((await reader('POST', '/auth/recovery/kept')).status).toBe(204);

            const login = await reader('POST', '/auth/login', READER_LOGIN);
            expect(login.body).toEqual({ username: 'Reader', isOwner: false });
            expect((await visitor(app)('POST', '/auth/recovery/kept')).status).toBe(401);
            // The one before is of no use any more, and the last one is.
            const reset = { username: 'Reader', password: NEW_PASSWORD };
            expect(await visitor(app)('POST', '/auth/reset', { ...reset, code })).toMatchObject(WRONG_CODE);
            expect((await visitor(app)('POST', '/auth/reset', { ...reset, code: second })).status).toBe(200);
        });

        it('sets a new password, signs in, and signs every other window out', async () => {
            const { accounts, app, reader, code } = await build();
            const other = visitor(app);
            await other('POST', '/auth/login', { username: 'Admin', password: OWNER.password });
            await reader('POST', '/auth/recovery/kept');
            const send = visitor(app);

            // As it may be written by hand.
            const byHand = code.toLowerCase().replaceAll('-', ' ').replaceAll('0', 'o').replaceAll('1', 'l');
            const reset = { username: 'reader', code: byHand, password: NEW_PASSWORD };
            const answer = await send('POST', '/auth/reset', reset);

            expect(answer).toMatchObject({ status: 200, body: { username: 'Reader', isOwner: false } });
            expect(codeIn(answer)).toMatch(CODE);
            expect(codeIn(answer)).not.toBe(code);
            expect(accounts.find('username', 'Reader')!.kept).toBe(0);
            expect((await send('GET', '/auth/me')).body).toEqual({ username: 'Reader', isOwner: false });
            expect((await reader('GET', '/auth/me')).status).toBe(401);
            expect((await other('GET', '/auth/me')).status).toBe(200);
            expect(await send('POST', '/auth/login', READER_LOGIN)).toMatchObject(WRONG);
            expect((await send('POST', '/auth/login', { ...READER_LOGIN, password: NEW_PASSWORD })).status).toBe(200);
        });

        it('takes a code only once, even when it is sent twice at the same time', async () => {
            const { app, code } = await build();
            const reset = { username: 'Reader', code, password: NEW_PASSWORD };

            const answers = await Promise.all([1, 2].map(() => visitor(app)('POST', '/auth/reset', reset)));

            expect(answers.map(({ status }) => status).sort()).toEqual([200, 401]);
            expect(await visitor(app)('POST', '/auth/reset', reset)).toMatchObject(WRONG_CODE);
        });

        it('opens a book whose password was guessed at too often', async () => {
            const { app, code } = await build();
            const send = visitor(app);
            await guess(send, 5);
            await send('POST', '/auth/reset', { username: 'Reader', code, password: NEW_PASSWORD });

            const login = { username: 'Reader', password: NEW_PASSWORD };
            expect((await send('POST', '/auth/login', login)).status).toBe(200);
        });

        it.each([
            ['a wrong code', 'Reader'],
            ['a name nobody has', 'Nobody'],
            ['the Admin, who has no code', 'Admin'],
        ])('refuses %s with the same words, and locks after five', async (__, username) => {
            const { app } = await build();
            const send = visitor(app);
            await send('POST', '/auth/login', { username: 'Admin', password: OWNER.password });
            const reset = { username, code: newRecoveryCode(), password: NEW_PASSWORD };

            for (let time = 0; time < 5; time += 1) {
                expect(await send('POST', '/auth/reset', reset)).toMatchObject(WRONG_CODE);
            }
            expect((await send('POST', '/auth/reset', { ...reset, username: username.toUpperCase() })).status).toBe(
                429,
            );
            expect(await send('POST', '/auth/reset', { ...reset, username: 'Another' })).toMatchObject(WRONG_CODE);
            // Wrong codes do not keep the person from signing in with the password.
            expect((await send('POST', '/auth/login', READER_LOGIN)).status).toBe(200);
        });

        it('counts wrong codes from the start after the right one', async () => {
            const { app, code } = await build();
            const send = visitor(app);
            const reset = { username: 'Reader', code: 'wrong', password: NEW_PASSWORD };
            for (let time = 0; time < 4; time += 1) await send('POST', '/auth/reset', reset);
            expect((await send('POST', '/auth/reset', { ...reset, code })).status).toBe(200);

            expect(await send('POST', '/auth/reset', reset)).toMatchObject(WRONG_CODE);
            expect(await send('POST', '/auth/reset', reset)).toMatchObject(WRONG_CODE);
        });

        it('holds the new password to the same rules', async () => {
            const { app, code } = await build();
            const reset = { username: 'Reader', code, password: 'password' };

            expect(await visitor(app)('POST', '/auth/reset', reset)).toMatchObject({
                status: 400,
                body: { error: 'password: does not follow every rule' },
            });
        });
    });

    it('drops what has run out when someone signs in', () => {
        const accounts = make();
        const { id } = accounts.add({ ...READER_ROW, username: 'Reader' });
        accounts.open('over', id, 1000);
        accounts.open('open', id, 1001);
        accounts.setTries('old', { wrong: 5, until: 499 });
        accounts.setTries('new', { wrong: 2, until: 500 });

        accounts.forgetOld(1000, 500);

        expect(accounts.owner('over', 0)).toBeUndefined();
        expect(accounts.owner('open', 0)).toMatchObject({ username: 'Reader' });
        expect(accounts.tries('old')).toBeUndefined();
        expect(accounts.tries('new')).toMatchObject({ wrong: 2, until: 500 });
    });

    it('clears old sessions and old tries at a sign in, and keeps those of today', async () => {
        const { accounts, app } = await build();
        const { id } = accounts.find('username', 'Reader')!;
        const now = Date.now();
        accounts.open('over', id, now);
        accounts.open('open', id, now + 1);
        accounts.setTries('old', { wrong: 1, until: now - 24 * 60 * 60 * 1000 - 1 });
        accounts.setTries('new', { wrong: 1, until: now - 24 * 60 * 60 * 1000 });

        await visitor(app)('POST', '/auth/login', READER_LOGIN);

        expect(accounts.owner('over', 0)).toBeUndefined();
        expect(accounts.owner('open', 0)).toBeDefined();
        expect(accounts.tries('old')).toBeUndefined();
        expect(accounts.tries('new')).toBeDefined();
    });
});

describe('what an earlier version has saved', () => {
    it('opens accounts of the demo, and gives them a code at the next sign in', async () => {
        const current = memoryAccounts();
        await visitor(createApp(memoryStore(), current))('POST', '/auth/signup', READER);
        const { id, username, email, salt, hash } = current.find('username', 'Reader')!;
        const kept = new Map([
            ['daybook:accounts', JSON.stringify({ accounts: [{ id, username, email, salt, hash }], sessions: {} })],
        ]);
        const storage = {
            /**
             * Reads what is saved.
             * @param key - Where.
             * @returns The text, if there is any.
             */
            getItem: (key: string) => kept.get(key) ?? null,
            /**
             * Saves a text.
             * @param key - Where.
             * @param value - The text.
             * @returns Nothing.
             */
            setItem: (key: string, value: string) => void kept.set(key, value),
        };
        const send = visitor(createApp(memoryStore(), storageAccounts(storage as Storage)));

        expect(codeIn(await send('POST', '/auth/login', READER_LOGIN))).toMatch(CODE);
    });

    it('opens a database made before there were recovery codes', () => {
        const path = join(folder.path, 'old.db');
        const old = new DatabaseSync(path);
        old.exec(`
            CREATE TABLE accounts (
                id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE, salt TEXT NOT NULL, hash TEXT NOT NULL
            );
            INSERT INTO accounts (username, email, salt, hash) VALUES ('Reader', 'reader@example.com', 's', 'h');
        `);
        old.close();

        const account = { username: 'Reader', salt: 's', hash: 'h', recovery: null, kept: 0 };
        expect(sqliteAccounts(path).find('username', 'Reader')).toMatchObject(account);
        // And once more, when the columns are there.
        expect(sqliteAccounts(path).find('username', 'Reader')).toMatchObject(account);
    });
});

describe('rules', () => {
    it.each([
        [0, 0],
        [4, 0],
        [5, 1],
        [6, 2],
        [10, 32],
        [11, 60],
        [500, 60],
    ])('after %i wrong tries the wait is %i minutes', (wrong, minutes) => {
        expect(lockMinutes(wrong)).toBe(minutes);
    });

    it.each([
        ['ab', false],
        ['abc', true],
        ['a_b-9', true],
        ['a b c', false],
        ['x'.repeat(20), true],
        ['x'.repeat(21), false],
    ])('finds the name "%s" fit: %s', (username, isFit) => {
        expect(USERNAME_RULE.pattern.test(username)).toBe(isFit);
        expect(signupInput.safeParse({ ...READER, username }).success).toBe(isFit);
    });

    it('makes another code each time, and tells two codes apart', async () => {
        const codes = new Set(Array.from({ length: 50 }, newRecoveryCode));

        expect(codes.size).toBe(50);
        expect(await digestCode('0123-ABCD')).toBe(await digestCode('o i23abcd'.replace(' ', '')));
        expect(await digestCode('0123-ABCD')).not.toBe(await digestCode('0123-ABCE'));
    });
});
