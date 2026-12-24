import { createApp } from './app';
import { browserStore } from './store';

const app = createApp(browserStore(globalThis.localStorage));

// The demo's transport: the API runs inside the page and keeps data on this device.
export const send = async (path: string, init?: RequestInit) => app.request(path, init);
