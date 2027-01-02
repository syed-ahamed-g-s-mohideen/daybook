import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { OWNER, type SignedIn } from '../shared/account';
import type { Account, Accounts } from './accounts';

// Works both on a server and inside a browser, so only Web Crypto is used.
const ITERATIONS = 600_000;
export const SESSION_SECONDS = 30 * 24 * 60 * 60;

/**
 * Writes bytes as hexadecimal.
 * @param bytes - The bytes.
 * @returns The text.
 */
const hex = (bytes: ArrayBuffer | Uint8Array) =>
    [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

/**
 * Makes a random value that cannot be guessed.
 * @returns 32 bytes as hexadecimal.
 */
export const randomHex = () => hex(crypto.getRandomValues(new Uint8Array(32)));

/**
 * Names a session by its token, so that what is kept cannot be used to sign in.
 * @param token - The token.
 * @returns Its SHA-256.
 */
export const digest = async (token: string) =>
    hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));

/**
 * Hashes a password slowly, with its salt.
 * @param password - The password.
 * @param salt - The salt.
 * @returns PBKDF2 with SHA-256.
 */
export async function hashPassword(password: string, salt: string) {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
        { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: ITERATIONS },
        key,
        256,
    );
    return hex(bits);
}

// Letters and digits that are not mistaken for one another when they are copied by hand: no I, L, O or U.
const CODE_LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * Makes a recovery code that cannot be guessed.
 * @returns 16 letters and digits in groups of four, which hold 80 random bits.
 */
export const newRecoveryCode = () =>
    [...crypto.getRandomValues(new Uint8Array(16))]
        .map((byte, at) => (at && at % 4 === 0 ? '-' : '') + CODE_LETTERS[byte % 32])
        .join('');

/**
 * Names a recovery code by its digest, however it was written: in small letters, without dashes or with an O for a 0.
 * A slow hash is not needed, as the code is random and long.
 * @param code - The code.
 * @returns Its SHA-256.
 */
export const digestCode = (code: string) =>
    digest(
        code
            .toUpperCase()
            .replace(/[^0-9A-Z]/g, '')
            .replace(/O/g, '0')
            .replace(/[IL]/g, '1'),
    );

/**
 * Keeps a new account with its password hashed, unless its name or email has been taken. Nothing is awaited between
 * the check and the write, so two requests at once cannot both take one name.
 * @param accounts - Where it is kept.
 * @param account - Who it is.
 * @param account.username - Name to sign in with.
 * @param account.email - Address.
 * @param account.password - Password, kept only as its hash.
 * @returns The account, or which of the two is taken.
 */
export async function addAccount(accounts: Accounts, account: { username: string; email: string; password: string }) {
    const salt = randomHex();
    const { username, email, password } = account;
    const hash = await hashPassword(password, salt);

    if (accounts.find('username', username)) return 'username';
    if (accounts.find('email', email)) return 'email';
    return accounts.add({ username, email, salt, hash, recovery: null, kept: 0 });
}

/**
 * Makes the account of the sample book if it is not there yet.
 * @param accounts - Where it is kept.
 */
export async function ensureOwner(accounts: Accounts) {
    if (!accounts.find('username', OWNER.username)) await addAccount(accounts, OWNER);
}

/**
 * What the page is told about an account.
 * @param account - The account.
 * @returns Its name, and whether it holds the sample book.
 */
export const describeAccount = (account: Account): SignedIn => ({
    username: account.username,
    isOwner: account.username === OWNER.username,
});

/**
 * Names where an account's workspace is kept. The sample book's account keeps the plain names, and the separator
 * is one that no workspace name may hold, so no request can reach the books of another account.
 * @param account - Who asks.
 * @param workspace - The workspace asked for.
 * @returns The name in the store.
 */
export const storageName = (account: Account, workspace: string) =>
    account.username === OWNER.username ? workspace : `u${account.id}_${workspace}`;

/**
 * How a session travels between the page and the API.
 */
export type Sessions = {
    read(c: Context): string | undefined;
    open(c: Context, token: string): void;
    close(c: Context): void;
};

// On a server: a cookie that the page cannot read and that no other site can send.
export const cookieSessions: Sessions = {
    /**
     * Reads the token that came with a request.
     * @param c - The request.
     * @returns The token.
     */
    read: (c) => getCookie(c, 'session'),
    /**
     * Gives the browser the token.
     * @param c - The request.
     * @param token - The token.
     */
    open(c, token) {
        const secure = new URL(c.req.url).protocol === 'https:';

        setCookie(c, 'session', token, {
            path: '/',
            httpOnly: true,
            sameSite: 'Strict',
            secure,
            maxAge: SESSION_SECONDS,
        });
    },
    /**
     * Takes the token back.
     * @param c - The request.
     */
    close(c) {
        deleteCookie(c, 'session', { path: '/' });
    },
};

// Inside a browser there is no cookie jar between the page and the API, so the token goes in headers.
export const headerSessions: Sessions = {
    /**
     * Reads the token that came with a request.
     * @param c - The request.
     * @returns The token.
     */
    read: (c) => c.req.header('authorization')?.replace(/^Bearer /, ''),
    /**
     * Hands the page the token to keep.
     * @param c - The request.
     * @param token - The token.
     */
    open(c, token) {
        c.header('x-session-token', token);
    },
    /**
     * Tells the page to forget its token.
     * @param c - The request.
     */
    close(c) {
        c.header('x-session-token', '');
    },
};
