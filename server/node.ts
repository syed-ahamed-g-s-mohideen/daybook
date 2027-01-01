import { existsSync } from 'node:fs';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { createApp } from './app';
import type { Store } from './store';
import type { Accounts } from './accounts';

/**
 * Serves the API and, when it has been built, the web app.
 * @param store - Where data is kept.
 * @param accounts - Who may sign in.
 * @param webRoot - Folder holding the built web app.
 * @param port - Port to listen on. 0 picks a free one.
 * @param hostname - Interface to bind; localhost keeps others out.
 * @returns The running server.
 */
export function startServer(store: Store, accounts: Accounts, webRoot: string, port: number, hostname = 'localhost') {
    const server = new Hono();

    server.route('/', createApp(store, accounts));
    if (existsSync(webRoot)) server.use('/*', serveStatic({ root: webRoot }));

    return serve({ fetch: server.fetch, port, hostname });
}
