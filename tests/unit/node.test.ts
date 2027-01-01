import { once } from 'node:events';
import { writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startServer } from '../../server/node';
import { memoryStore } from '../../server/store';
import { SESSION, signedInAccounts, tempFolder } from './helpers';

const folder = tempFolder();

/**
 * Starts a server on a free port and gives its address and the way to stop it.
 * @param webRoot - Folder of the built page.
 * @returns The address and the stopper.
 */
const start = async (webRoot: string) => {
    const server = startServer(memoryStore(), signedInAccounts().accounts, webRoot, 0);
    await once(server, 'listening');

    return {
        url: `http://localhost:${(server.address() as AddressInfo).port}`,
        /**
         * Stops the server.
         * @returns Resolves once it is closed.
         */
        stop: () => new Promise((resolve) => server.close(resolve)),
    };
};

afterAll(() => folder.remove());

describe.each([
    ['with the web app built', () => folder.path, 200],
    ['before the web app is built', () => join(folder.path, 'missing'), 404],
])('the server %s', (_, webRoot, pageStatus) => {
    let server: Awaited<ReturnType<typeof start>>;

    beforeAll(async () => {
        writeFileSync(join(folder.path, 'index.html'), '<title>Planner</title>');
        server = await start(webRoot());
    });
    afterAll(() => server.stop());

    it('serves the API', async () => {
        const response = await fetch(`${server.url}/api/settings`, { headers: { cookie: `session=${SESSION}` } });

        expect(await response.json()).toEqual({ currency: 'INR' });
    });

    it('says in JSON that an API address does not exist', async () => {
        const response = await fetch(`${server.url}/api/nothing`, { headers: { cookie: `session=${SESSION}` } });

        expect(response.status).toBe(404);
        expect(await response.text()).toBe('{"error":"No such address"}');
    });

    it(`answers ${pageStatus} for the page`, async () => {
        expect((await fetch(`${server.url}/`)).status).toBe(pageStatus);
    });
});

describe('bind address', () => {
    it('binds to localhost by default and accepts an explicit hostname', async () => {
        const defaultServer = startServer(memoryStore(), signedInAccounts().accounts, join(folder.path, 'missing'), 0);
        await once(defaultServer, 'listening');
        const defaultAddr = (defaultServer.address() as AddressInfo).address;
        await new Promise((resolve) => defaultServer.close(resolve));
        expect(['127.0.0.1', '::1']).toContain(defaultAddr);

        const customServer = startServer(
            memoryStore(),
            signedInAccounts().accounts,
            join(folder.path, 'missing'),
            0,
            '127.0.0.1',
        );
        await once(customServer, 'listening');
        const customAddr = (customServer.address() as AddressInfo).address;
        await new Promise((resolve) => customServer.close(resolve));
        expect(customAddr).toBe('127.0.0.1');
    });
});
