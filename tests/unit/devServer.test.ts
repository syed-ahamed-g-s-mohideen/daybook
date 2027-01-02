import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startServer } from '../../server/node';
import { memoryStore } from '../../server/store';
import { SESSION, signedInAccounts } from './helpers';

// The way the README starts the app: Vite serves the page and passes on what goes to the API.
describe('the development server', () => {
    const api = startServer(memoryStore(), signedInAccounts().accounts, 'missing', 0);
    let web: ViteDevServer;
    let url = '';

    beforeAll(async () => {
        if (!api.listening) await once(api, 'listening');
        const target = `http://localhost:${(api.address() as AddressInfo).port}`;
        web = await createServer({
            configFile: join(import.meta.dirname, '../../vite.config.ts'),
            logLevel: 'silent',
            server: { port: 0, proxy: { '/api': { target } } },
        });
        await web.listen();
        url = `http://localhost:${(web.httpServer!.address() as AddressInfo).port}`;
    });
    afterAll(async () => {
        await web.close();
        await new Promise((resolve) => api.close(resolve));
    });

    it.each([
        ['saves what its own page sends', () => url, 201],
        ['refuses what another site sends', () => 'https://evil.example', 403],
    ])('%s', async (_, origin, status) => {
        const response = await fetch(`${url}/api/todos`, {
            method: 'POST',
            headers: { Origin: origin(), 'Content-Type': 'application/json', Cookie: `session=${SESSION}` },
            body: JSON.stringify({ title: 'Try it out', priority: 'normal', done: false }),
        });

        expect(response.status).toBe(status);
    });
});
