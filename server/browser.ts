import { localDate } from '../shared/dates';
import { emptyData } from '../shared/schemas';
import { ACCOUNTS_KEY, storageAccounts } from './accounts';
import { createApp } from './app';
import { digest, headerSessions, storageName } from './auth';
import { sampleData } from './sample';
import { browserStore } from './store';

// The database is async, so what a request needs is read before it and written after.
const saved = new Map<string, string>();

const memory = {
    /**
     * Gives a text that was read for the request being answered.
     * @param key - Its entry.
     * @returns The text, or null when nothing was saved.
     */
    getItem: (key: string) => saved.get(key) ?? null,
    /**
     * Keeps a text to be written to the device.
     * @param key - Its entry.
     * @param value - The text.
     */
    setItem: (key: string, value: string) => {
        saved.set(key, value);
    },
};
// Only the default workspace of the Admin book starts with sample data.
const store = browserStore(memory, (workspace) =>
    workspace === 'default' ? sampleData(localDate(new Date())) : emptyData(),
);
const accounts = storageAccounts(memory);

const app = createApp(store, accounts, headerSessions);

let database: Promise<IDBDatabase> | undefined;

/**
 * Opens the database of the demo, and makes it on the first visit.
 * @returns The database, with its one object store.
 */
function openDatabase() {
    return new Promise<IDBDatabase>((resolve, reject) => {
        const opening = indexedDB.open('daybook', 1);

        /**
         * Makes the one object store of a new database.
         */
        opening.onupgradeneeded = () => {
            opening.result.createObjectStore('data');
        };
        /**
         * Hands over the open database.
         */
        opening.onsuccess = () => {
            const db = opening.result;
            /**
             * Forgets a connection that was closed, so that the next request opens one.
             */
            db.onclose = () => {
                database = undefined;
            };
            /**
             * Closes the connection so that another tab can upgrade the database.
             */
            db.onversionchange = () => {
                db.close();
                database = undefined;
            };
            resolve(db);
        };
        /**
         * Passes on why the database could not be opened.
         */
        opening.onerror = () => {
            reject(opening.error);
        };
    });
}

/**
 * Returns the cached database connection, dropping a failed one.
 * @returns The open IndexedDB connection.
 */
function getDatabase() {
    return (database ??= openDatabase().catch((error: unknown) => {
        database = undefined;
        throw error;
    }));
}

/**
 * Opens a transaction, reconnecting once if the connection closed.
 * @param mode - Whether the data will be changed.
 * @returns The started transaction.
 */
async function startTransaction(mode: IDBTransactionMode) {
    try {
        return (await getDatabase()).transaction('data', mode);
    } catch (error) {
        if (error instanceof Error && error.name === 'InvalidStateError') {
            database = undefined;
            return (await getDatabase()).transaction('data', mode);
        }
        throw error;
    }
}

/**
 * Asks one thing of the object store in a transaction of its own.
 * @param mode - Whether the data will be changed.
 * @param ask - The one thing to ask of the object store.
 * @returns Its answer, once the transaction is committed.
 */
async function inDatabase<T>(mode: IDBTransactionMode, ask: (data: IDBObjectStore) => IDBRequest<T>) {
    const transaction = await startTransaction(mode);
    const request = ask(transaction.objectStore('data'));

    return new Promise<T>((resolve, reject) => {
        /**
         * Hands over the answer once the transaction is committed.
         */
        transaction.oncomplete = () => {
            resolve(request.result);
        };
        /**
         * Passes on why the transaction was given up.
         */
        transaction.onabort = () => {
            reject(transaction.error);
        };
    });
}

/**
 * Brings one entry of the device into memory.
 * @param key - The entry.
 * @returns What the device holds, before what an earlier visit left in localStorage moved over.
 */
async function load(key: string) {
    const stored = await inDatabase<string | undefined>('readonly', (data) => data.get(key));
    const text = stored ?? localStorage.getItem(key);

    if (text === null) saved.delete(key);
    else saved.set(key, text);
    return stored;
}

/**
 * Writes an entry back if the request changed it, and leaves no copy in localStorage.
 * @param key - The entry.
 * @param stored - What the device held before.
 */
async function keep(key: string, stored: string | undefined) {
    const text = saved.get(key);

    if (text !== undefined && text !== stored) {
        await inDatabase('readwrite', (data) => data.put(text, key));
        localStorage.removeItem(key);
    }
}

// The page keeps its session here, as it has no cookie that the API inside it could read.
const SESSION_KEY = 'daybook:session';

/**
 * Lets the API answer one request, on the data that the device keeps.
 * @param path - Address within the page.
 * @param init - Method, headers and body.
 * @returns The API's answer, with any change it made already saved.
 */
async function answer(path: string, init?: RequestInit) {
    const headers = new Headers(init?.headers);
    const token = localStorage.getItem(SESSION_KEY);
    if (token) headers.set('authorization', `Bearer ${token}`);
    const accountsBefore = await load(ACCOUNTS_KEY);
    // The sender's session says which account's book to read.
    const account = token ? accounts.owner(await digest(token), Date.now()) : undefined;
    const key = account && `daybook:${storageName(account, headers.get('X-Workspace') ?? 'default')}`;
    const before = key ? await load(key) : undefined;

    const response = await app.request(path, { ...init, headers });
    const opened = response.headers.get('x-session-token');
    if (opened) localStorage.setItem(SESSION_KEY, opened);
    else if (opened === '') localStorage.removeItem(SESSION_KEY);

    await keep(ACCOUNTS_KEY, accountsBefore);
    if (key) await keep(key, before);
    return response;
}

// The demo runs the API in the page; open tabs share data, so requests take turns.
/**
 * Sends a request of the page to the API that runs inside it.
 * @param path - Address within the page.
 * @param init - Method, headers and body.
 * @returns The answer, or status 500 when the device cannot store data.
 */
export const send = (path: string, init?: RequestInit): Promise<Response> =>
    navigator.locks
        .request('daybook', () => answer(path, init))
        .catch(
            () =>
                new Response(
                    JSON.stringify({
                        error: 'The data on this device cannot be used. Reload the page or check that this site may store data.',
                    }),
                    { status: 500 },
                ),
        );
