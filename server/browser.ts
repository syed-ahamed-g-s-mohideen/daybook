import { createApp } from './app';
import { browserStore } from './store';

const app = createApp(browserStore(globalThis.localStorage));

/**
 * The live demo's transport: the API answers inside the page and keeps data on this device.
 * @param path - API path.
 * @param init - Request options.
 * @returns The response.
 */
export const send = async (path: string, init?: RequestInit) => app.request(path, init);
