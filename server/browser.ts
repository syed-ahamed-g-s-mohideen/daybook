import { localDate } from '../shared/dates';
import { emptyData } from '../shared/schemas';
import { createApp } from './app';
import { sampleData } from './sample';
import { browserStore } from './store';

// The saved text while a request is answered. The store must answer at once and the database cannot, so the
// database is read before the request and written after it.
let saved: string | null = null;

// A first visit to the default demo workspace has something to look at; newly created profiles start empty.
const memory = {
    /**
     * Gives the text of the request that is being answered.
     * @returns The saved data, or null when nothing was saved.
     */
    getItem: () => saved,
    /**
     * Keeps the text to be written to the device.
     * @param _key - Entry that the store names; one request holds one workspace only.
     * @param value - The data as text.
     */
    setItem: (_key: string, value: string) => {
        saved = value;
    },
};
const store = browserStore(memory, (workspace) =>
    workspace === 'default' ? sampleData(localDate(new Date())) : emptyData(),
);

const app = createApp(store);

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
 * Lets the API answer one request, on the data that the device keeps.
 * @param path - Address within the page.
 * @param init - Method, headers and body.
 * @returns The API's answer, with any change it made already saved.
 */
async function answer(path: string, init?: RequestInit) {
    const key = `daybook:${new Headers(init?.headers).get('X-Workspace') ?? 'default'}`;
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
