import type { Context, Hono } from 'hono';
import type { BlankSchema } from 'hono/types';
import { type Entered, lockMinutes, loginInput, OWNER, resetInput, signupInput } from '../shared/account';
import type { Account, Accounts } from './accounts';
import {
    addAccount,
    describeAccount,
    digest,
    digestCode,
    ensureOwner,
    hashPassword,
    newRecoveryCode,
    randomHex,
    SESSION_SECONDS,
    type Sessions,
} from './auth';
import { check, Refusal, sentJson } from './requests';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/**
 * Adds what someone without a session may ask: to sign up, sign in, sign out and set a new password.
 * @param app - The API.
 * @param accounts - Who may sign in.
 * @param sessions - How a session travels.
 * @returns What finds the sender of a request, and what notes that a recovery code is written down.
 */
export function addAuthRoutes<E extends { Variables: { workspace: string; account: Account } }>(
    app: Hono<E, BlankSchema, '/api'>,
    accounts: Accounts,
    sessions: Sessions,
) {
    /**
     * Finds who sent a request.
     * @param c - The request.
     * @returns The account whose session came with it.
     */
    const sender = async (c: Context) => {
        const token = sessions.read(c);
        const account = token ? accounts.owner(await digest(token), Date.now()) : undefined;
        // All windows of a browser share the session, so a window says whose book it shows. Once someone else has
        // signed in, it may neither read nor write in that person's book.
        const shown = c.req.header('x-account');

        return shown === undefined || shown === account?.username ? account : undefined;
    };

    /**
     * Signs an account in, and drops what has run out.
     * @param c - The request.
     * @param account - The account.
     */
    const startSession = async (c: Context, account: Account) => {
        const token = randomHex();
        const session = await digest(token);
        const now = Date.now();

        accounts.forgetOld(now, now - DAY);
        accounts.open(session, account.id, now + SESSION_SECONDS * 1000);
        sessions.open(c, token);
    };

    /**
     * Counts a try before it is checked, so that many sent at once count too. A right one is forgotten afterwards.
     * @param c - The request.
     * @param name - What is tried.
     * @throws {Error} A refusal with status 429 while the name is locked.
     */
    const countTry = (c: Context, name: string) => {
        const now = Date.now();
        const { wrong, until } = accounts.tries(name) ?? { wrong: 0, until: 0 };

        if (until > now) {
            const minutes = Math.ceil((until - now) / MINUTE);
            c.header('Retry-After', String(Math.ceil((until - now) / 1000)));
            throw new Refusal(
                429,
                `Too many wrong tries. Try again in ${minutes === 1 ? 'a minute' : `${minutes} minutes`}.`,
            );
        }
        // A day without a try starts afresh.
        const tries = until < now - DAY ? 1 : wrong + 1;
        accounts.setTries(name, { wrong: tries, until: now + lockMinutes(tries) * MINUTE });
    };

    /**
     * Gives an account a new recovery code, which takes the place of the one before.
     * @param account - The account.
     * @returns The account and the code, as the page is told.
     */
    const withNewCode = async (account: Account): Promise<Entered> => {
        const recoveryCode = newRecoveryCode();

        accounts.setRecovery(account.id, await digestCode(recoveryCode), 0);
        return { ...describeAccount(account), recoveryCode };
    };

    app.post('/auth/signup', async (c) => {
        const { username, email, password } = check(signupInput, await sentJson(c));

        await ensureOwner(accounts);
        const account = await addAccount(accounts, { username, email, password });
        if (account === 'username') throw new Refusal(409, 'username: is taken');
        if (account === 'email') throw new Refusal(409, 'email: already has an account');

        await startSession(c, account);
        return c.json(await withNewCode(account), 201);
    });

    app.post('/auth/login', async (c) => {
        const { username, password } = check(loginInput, await sentJson(c));
        const tried = `login:${username.toLowerCase()}`;
        // Anyone may sign in as the Admin, so a lock would only keep visitors out.
        const isOwner = username.toLowerCase() === OWNER.username.toLowerCase();

        if (!isOwner) countTry(c, tried);
        await ensureOwner(accounts);
        // The hash is made for an unknown name too, so that the time taken does not tell which names exist.
        const hash = await hashPassword(password, accounts.find('username', username)?.salt ?? '');
        // Read after the wait, as the password may have been changed meanwhile.
        const account = accounts.find('username', username);
        if (!account || hash !== account.hash) throw new Refusal(401, 'Wrong username or password');

        accounts.forgetTries(tried);
        await startSession(c, account);
        // Until a code is written down there is a new one at each sign in. An older account gets its first here.
        return c.json(isOwner || account.kept ? describeAccount(account) : await withNewCode(account));
    });

    app.post('/auth/reset', async (c) => {
        const { username, code, password } = check(resetInput, await sentJson(c));
        const tried = `reset:${username.toLowerCase()}`;

        countTry(c, tried);
        const sent = await digestCode(code);
        const salt = randomHex();
        const hash = await hashPassword(password, salt);
        // Read after the last wait, so that two requests at once cannot both use one code.
        const account = accounts.find('username', username);
        if (!account || account.recovery !== sent) throw new Refusal(401, 'Wrong username or recovery code');

        accounts.setRecovery(account.id, null, 0);
        accounts.setPassword(account.id, salt, hash);
        accounts.forgetTries(tried);
        accounts.forgetTries(`login:${username.toLowerCase()}`);
        await startSession(c, account);
        return c.json(await withNewCode(account));
    });

    app.post('/auth/logout', async (c) => {
        const token = sessions.read(c);
        const isOfOther = c.req.header('x-account') !== undefined && !(await sender(c));

        // A window of an earlier account leaves the session of the one that is signed in now.
        if (isOfOther) return c.body(null, 204);
        if (token) accounts.close(await digest(token));
        sessions.close(c);
        return c.body(null, 204);
    });

    /**
     * Notes that the recovery code is written down, so that it is not shown again.
     * @param c - The request.
     * @param account - Who sent it.
     * @returns An answer without a body.
     */
    const keepCode = (c: Context, account: Account) => {
        accounts.setRecovery(account.id, account.recovery, 1);
        return c.body(null, 204);
    };

    return { sender, keepCode };
}
