import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { memoryStore } from '../../server/store';
import { createApp } from '../../server/app';

/**
 * Makes a new temporary folder and the way to remove it.
 * @returns Its path and the remover.
 */
export const tempFolder = () => {
    const path = mkdtempSync(join(tmpdir(), 'daybook-'));

    return {
        path,
        /**
         * Removes the folder with all in it.
         */
        remove: () => {
            rmSync(path, { recursive: true, force: true });
        },
    };
};

/**
 * Calls the API the way one browser would: always with the same workspace cookie, or none.
 * @param app - The app to call.
 * @param workspace - Value of the cookie, if one is sent.
 * @returns The sender and the adder.
 */
export const client = (app = createApp(memoryStore()), workspace?: string) => {
    /**
     * Sends one request.
     * @param method - HTTP method.
     * @param path - Address below /api.
     * @param body - A value to send as JSON, or raw text.
     * @returns The status and the parsed body.
     */
    const send = async <T = Record<string, unknown>>(method: string, path: string, body?: unknown) => {
        const response = await app.request(`/api${path}`, {
            method,
            headers: workspace === undefined ? {} : { Cookie: `workspace=${workspace}` },
            body: typeof body === 'string' || body === undefined ? body : JSON.stringify(body),
        });
        const text = await response.text();

        return { status: response.status, body: (text ? JSON.parse(text) : undefined) as T };
    };

    /**
     * Adds an item that must be accepted and returns its id.
     * @param collection - Name of the collection.
     * @param item - Fields of the item.
     * @returns The id.
     */
    const add = async (collection: string, item: object) => {
        const { status, body } = await send<{ id: string }>('POST', `/${collection}`, item);
        if (status !== 201) throw new Error(`${collection} was refused: ${JSON.stringify(body)}`);

        return body.id;
    };

    return { send, add };
};

/**
 * Stands in for the parts of IndexedDB and Web Locks that the demo uses. As with the real ones, every answer
 * comes a moment later, so two tabs can get in each other's way.
 * @returns The two stand-ins, what the database holds, and switches that make it fail.
 */
export const fakeDevice = () => {
    const saved = new Map<string, string>();
    const fails = { open: false, write: false, closedOnce: false, transaction: false };
    let queue: Promise<unknown> = Promise.resolve();
    let opens = 0;
    let closes = 0;

    const database = {
        /**
         * Does nothing until the code under test sets it.
         */
        onclose: () => {},
        /**
         * Does nothing until the code under test sets it.
         */
        onversionchange: () => {},
        /**
         * Counts that the connection was closed.
         */
        close: () => {
            closes += 1;
        },
        /**
         * Does nothing, as the store is a map.
         */
        createObjectStore: () => {},
        /**
         * Starts a transaction, or fails as the switches say.
         * @returns The transaction.
         */
        transaction: () => {
            if (fails.closedOnce) {
                fails.closedOnce = false;
                const error = new Error('The database connection is closing.');
                error.name = 'InvalidStateError';
                throw error;
            }
            if (fails.transaction) throw new Error('unexpected transaction error');
            const transaction = {
                error: new Error('aborted'),
                /**
                 * Does nothing until the code under test sets it.
                 */
                oncomplete: () => {},
                /**
                 * Does nothing until the code under test sets it.
                 */
                onabort: () => {},
                /**
                 * Gives the one object store.
                 * @returns Its get and put.
                 */
                objectStore: () => ({
                    /**
                     * Asks for a value.
                     * @param key - Entry name.
                     * @returns The request.
                     */
                    get: (key: string) => ask(() => saved.get(key)),
                    /**
                     * Asks to keep a value.
                     * @param value - The text.
                     * @param key - Entry name.
                     * @returns The request.
                     */
                    put: (value: string, key: string) => ask(() => void saved.set(key, value), fails.write),
                }),
            };
            /**
             * Answers a request a moment later.
             * @param run - Does the work.
             * @param refused - Whether the transaction is given up instead.
             * @returns The request.
             */
            const ask = (run: () => unknown, refused = false) => {
                const request = { result: undefined as unknown };

                setTimeout(() => {
                    if (refused) return transaction.onabort();
                    request.result = run();
                    transaction.oncomplete();
                });
                return request;
            };

            return transaction;
        },
    };

    const indexedDB = {
        /**
         * Opens the database a moment later.
         * @returns The request.
         */
        open: () => {
            opens += 1;
            const opening = {
                result: database,
                error: new Error('refused'),
                /**
                 * Does nothing until the code under test sets it.
                 */
                onupgradeneeded: () => {},
                /**
                 * Does nothing until the code under test sets it.
                 */
                onsuccess: () => {},
                /**
                 * Does nothing until the code under test sets it.
                 */
                onerror: () => {},
            };

            setTimeout(() => {
                if (fails.open) return opening.onerror();
                opening.onupgradeneeded();
                opening.onsuccess();
            });
            return opening;
        },
    };

    const locks = {
        /**
         * Runs one holder of the lock after another.
         * @param _name - Name of the lock; there is only one.
         * @param run - The work to do while holding it.
         * @returns What the work answers.
         */
        request: (_name: string, run: () => Promise<unknown>) => {
            const turn = queue.then(run);

            queue = turn.catch(() => {});
            return turn;
        },
    };

    return {
        indexedDB,
        navigator: { locks },
        saved,
        fails,
        /**
         * Tells how often the database was opened and closed.
         * @returns Both counts.
         */
        counts: () => ({ opens, closes }),
        /**
         * Closes the connection from the side of the browser.
         * @returns Nothing.
         */
        triggerClose: () => database.onclose(),
        /**
         * Asks for an upgrade, as another tab does.
         * @returns Nothing.
         */
        triggerVersionChange: () => database.onversionchange(),
    };
};
