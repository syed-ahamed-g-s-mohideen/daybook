import { localDate } from '../shared/dates';
import { createApp } from './app';
import { sampleData } from './sample';
import { browserStore } from './store';

// The name the data is kept under. Earlier visits used the same name in localStorage.
const KEY = 'daybook:default';

// The saved text while a request is answered. The store must answer at once and the database cannot, so the
// database is read before the request and written after it.
let saved: string | null = null;

// A first visit to the demo has something to look at.
const app = createApp(
    browserStore({ getItem: () => saved, setItem: (_key, value) => void (saved = value) }, () =>
        sampleData(localDate(new Date())),
    ),
);

let database: Promise<IDBDatabase> | undefined;

/**
 * @returns The database, with its one object store.
 */
function openDatabase() {
    return new Promise<IDBDatabase>((resolve, reject) => {
        const opening = indexedDB.open('daybook', 1);

        opening.onupgradeneeded = () => opening.result.createObjectStore('data');
        opening.onsuccess = () => resolve(opening.result);
        opening.onerror = () => reject(opening.error);
    });
}

/**
 * @param mode - Whether the data will be changed.
 * @param ask - The one thing to ask of the object store.
 * @returns Its answer, once the transaction is committed.
 */
async function inDatabase<T>(mode: IDBTransactionMode, ask: (data: IDBObjectStore) => IDBRequest<T>) {
    const transaction = (await (database ??= openDatabase())).transaction('data', mode);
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
    const stored = await inDatabase<string | undefined>('readonly', (data) => data.get(KEY));

    // What an earlier visit left in localStorage moves over, and no copy stays behind.
    saved = stored ?? localStorage.getItem(KEY);
    const response = await app.request(path, init);

    if (saved !== null && saved !== stored) {
        await inDatabase('readwrite', (data) => data.put(saved, KEY));
        localStorage.removeItem(KEY);
    }
    return response;
}

// The demo's transport: the API runs inside the page and keeps data on this device. Every open tab shares that
// data, so one request at a time holds it, from the read to the saved write.
export const send = (path: string, init?: RequestInit): Promise<Response> =>
    navigator.locks
        .request('daybook', () => answer(path, init))
        .catch(
            () => new Response(JSON.stringify({ error: 'The data on this device cannot be used' }), { status: 500 }),
        );
