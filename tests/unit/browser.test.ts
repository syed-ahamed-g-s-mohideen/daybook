import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const saved = new Map<string, string>();

beforeEach(() => {
    saved.clear();
    vi.resetModules();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 0, 15, 12));
    vi.stubGlobal('localStorage', {
        getItem: (key: string) => saved.get(key) ?? null,
        setItem: (key: string, value: string) => void saved.set(key, value),
    });
});
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

// Importing the transport afresh is what opening the page again does.
const openPage = async () => {
    vi.resetModules();
    const { send } = await import('../../server/browser');

    return async (path: string, init?: RequestInit) => {
        const response = await send(path, init);
        return { status: response.status, body: response.status === 204 ? undefined : await response.json() };
    };
};

describe('the demo transport', () => {
    it('answers requests in the page and keeps the data on the device', async () => {
        const send = await openPage();

        const added = await send('/api/notes', {
            method: 'POST',
            body: JSON.stringify({ title: 'Offline', body: '', pinned: false }),
        });

        expect(added.status).toBe(201);
        expect(JSON.parse(saved.get('daybook:default')!).notes).toContainEqual(added.body);
        expect((await send('/api/notes')).body).toContainEqual(added.body);
    });

    it('shows the sample on a first visit, dated that day and kept', async () => {
        const send = await openPage();
        const { body } = await send('/api/todos');

        vi.setSystemTime(new Date(2026, 1, 20, 12));
        const later = await openPage();

        expect(body).toContainEqual(expect.objectContaining({ title: 'Renew the bike insurance', due: '2026-01-15' }));
        expect((await later('/api/todos')).body).toEqual(body);
    });

    it('leaves what a visitor already has', async () => {
        const note = { id: 'mine', title: 'Mine', body: '', pinned: false };
        saved.set('daybook:default', JSON.stringify({ notes: [note] }));
        const send = await openPage();

        expect((await send('/api/notes')).body).toEqual([note]);
        expect((await send('/api/todos')).body).toEqual([]);
    });

    it('stays empty once everything is deleted', async () => {
        const send = await openPage();
        await send('/api/todos');

        await send('/api/data', { method: 'DELETE' });
        const later = await openPage();

        expect((await later('/api/todos')).body).toEqual([]);
        expect((await later('/api/notes')).body).toEqual([]);
    });
});
