import { localDate } from '../shared/dates';
import { emptyData } from '../shared/schemas';
import { createApp } from './app';
import { sampleData } from './sample';
import { browserStore } from './store';

// The saved text while a request is answered. The store must answer at once and the database cannot, so the
// database is read before the request and written after it.
let saved: string | null = null;

/**
 * Reads the active workspace id from the browser cookie.
 * @returns Workspace id, or "default" when no workspace cookie is set.
 */
function activeWorkspace() {
    const match = /(?:^|;\s*)workspace=([^;]+)/.exec(document.cookie);
    return match ? decodeURIComponent(match[1]) : 'default';
}

// A first visit to the default demo workspace has something to look at; newly created profiles start empty.
const inner = browserStore({ getItem: () => saved, setItem: (_key, value) => void (saved = value) }, (workspace) =>
    workspace === 'default' ? sampleData(localDate(new Date())) : emptyData(),
);

// Browsers forbid setting the Cookie header on Fetch Request objects, so the demo store reads activeWorkspace()
// directly instead of forwarding cookies through app.request headers.
const app = createApp({
    read: () => inner.read(activeWorkspace()),
    write: (_workspace, data) => inner.write(activeWorkspace(), data),
});

let database: Promise<IDBDatabase> | undefined;

/**
 * @returns The database, with its one object store.
 */
function openDatabase() {
    return new Promise<IDBDatabase>((resolve, reject) => {
        const opening = indexedDB.open('daybook', 1);

        opening.onupgradeneeded = () => opening.result.createObjectStore('data');
        opening.onsuccess = () => {
            const db = opening.result;
            db.onclose = () => {
                database = undefined;
            };
            db.onversionchange = () => {
                db.close();
                database = undefined;
            };
            resolve(db);
        };
        opening.onerror = () => reject(opening.error);
    });
}

/**
 * Returns the cached database connection, clearing the cache if opening fails so later requests can recover.
 * @returns The open IndexedDB connection.
 */
function getDatabase() {
    return (database ??= openDatabase().catch((error: unknown) => {
        database = undefined;
        throw error;
    }));
}

/**
 * Opens an object store transaction, retrying once with a fresh connection if the browser closed the old one.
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
 * @param mode - Whether the data will be changed.
 * @param ask - The one thing to ask of the object store.
 * @returns Its answer, once the transaction is committed.
 */
async function inDatabase<T>(mode: IDBTransactionMode, ask: (data: IDBObjectStore) => IDBRequest<T>) {
    const transaction = await startTransaction(mode);
    const request = ask(transaction.objectStore('data'));

    return new Promise<T>((resolve, reject) => {
        transaction.oncomplete = () => resolve(request.result);
        transaction.onabort = () => reject(transaction.error);
    });
}

/**
 * @param path - Address within the page.
 * @param init - Method, headers and body.
 * @returns The API's answer, with any change it made already saved.
 */
async function answer(path: string, init?: RequestInit) {
    const key = `daybook:${activeWorkspace()}`;
    const stored = await inDatabase<string | undefined>('readonly', (data) => data.get(key));

    // What an earlier visit left in localStorage moves over, and no copy stays behind.
    saved = stored ?? localStorage.getItem(key);
    const response = await app.request(path, init);

    if (saved !== null && saved !== stored) {
        await inDatabase('readwrite', (data) => data.put(saved, key));
        localStorage.removeItem(key);
    }
    return response;
}

// The demo's transport: the API runs inside the page and keeps data on this device. Every open tab shares that
// data, so one request at a time holds it, from the read to the saved write.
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
