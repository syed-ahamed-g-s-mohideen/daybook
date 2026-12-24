import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const saved = new Map<string, string>();

beforeEach(() => {
    saved.clear();
    vi.resetModules();
    vi.stubGlobal('localStorage', {
        getItem: (key: string) => saved.get(key) ?? null,
        setItem: (key: string, value: string) => void saved.set(key, value),
    });
});
afterEach(() => vi.unstubAllGlobals());

describe('the demo transport', () => {
    it('answers requests in the page and keeps the data on the device', async () => {
        const { send } = await import('../../server/browser');

        const added = await send('/api/notes', {
            method: 'POST',
            body: JSON.stringify({ title: 'Offline', body: '', pinned: false }),
        });

        expect(added.status).toBe(201);
        expect(JSON.parse(saved.get('daybook:default')!)).toMatchObject({ notes: [{ title: 'Offline' }] });
        expect(await (await send('/api/notes')).json()).toMatchObject([{ title: 'Offline' }]);
    });
});
