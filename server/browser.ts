import { localDate } from '../shared/dates';
import { createApp } from './app';
import { sampleData } from './sample';
import { browserStore } from './store';

// A first visit to the demo has something to look at.
const app = createApp(browserStore(globalThis.localStorage, () => sampleData(localDate(new Date()))));

// The demo's transport: the API runs inside the page and keeps data on this device.
export const send = async (path: string, init?: RequestInit) => app.request(path, init);
