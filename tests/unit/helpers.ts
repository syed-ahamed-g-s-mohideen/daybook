import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { memoryStore } from '../../server/store';
import { createApp } from '../../server/app';

// A new temporary folder and the way to remove it.
export const tempFolder = () => {
    const path = mkdtempSync(join(tmpdir(), 'daybook-'));

    return { path, remove: () => rmSync(path, { recursive: true, force: true }) };
};

// Calls the API the way one browser would: always with the same workspace cookie, or none.
export const client = (app = createApp(memoryStore()), workspace?: string) => {
    const send = async <T = Record<string, unknown>>(method: string, path: string, body?: unknown) => {
        const response = await app.request(`/api${path}`, {
            method,
            headers: workspace === undefined ? {} : { Cookie: `workspace=${workspace}` },
            body: typeof body === 'string' || body === undefined ? body : JSON.stringify(body),
        });
        const text = await response.text();

        return { status: response.status, body: (text ? JSON.parse(text) : undefined) as T };
    };

    // Adds an item that must be accepted and returns its id.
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
        onclose: () => {},
        onversionchange: () => {},
        close: () => {
            closes += 1;
        },
        createObjectStore: () => {},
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
                oncomplete: () => {},
                onabort: () => {},
                objectStore: () => ({
                    get: (key: string) => ask(() => saved.get(key)),
                    put: (value: string, key: string) => ask(() => void saved.set(key, value), fails.write),
                }),
            };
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
        open: () => {
            opens += 1;
            const opening = {
                result: database,
                error: new Error('refused'),
                onupgradeneeded: () => {},
                onsuccess: () => {},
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
        counts: () => ({ opens, closes }),
        triggerClose: () => database.onclose(),
        triggerVersionChange: () => database.onversionchange(),
    };
};
