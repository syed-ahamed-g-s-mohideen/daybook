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
