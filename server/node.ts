import { existsSync } from 'node:fs';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { createApp } from './app';
import type { Store } from './store';

/**
 * Serves the API and, when it has been built, the web app.
 * @param store - Where data is kept.
 * @param webRoot - Folder holding the built web app.
 * @param port - Port to listen on. 0 picks a free one.
 * @param hostname - Interface to bind to. Defaults to localhost so other machines on the network cannot reach it.
 * @returns The running server.
 */
export function startServer(store: Store, webRoot: string, port: number, hostname = 'localhost') {
    const server = new Hono();

    server.route('/', createApp(store));
    if (existsSync(webRoot)) server.use('/*', serveStatic({ root: webRoot }));

    return serve({ fetch: server.fetch, port, hostname });
}
