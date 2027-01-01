// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../web/src/api';
import { useBook } from '../../web/src/useBook';

vi.mock('../../web/src/api', () => ({ api: vi.fn() }));

type Request = { path: string; answer: (body: unknown) => Promise<void>; fail: (message: string) => Promise<void> };

let requests: Request[];

// The test decides the order of answers.
beforeEach(() => {
    requests = [];
    vi.useFakeTimers({ now: new Date(2026, 5, 15, 12) });
    vi.mocked(api).mockImplementation(
        (path) =>
            new Promise((resolve, reject) => {
                requests.push({
                    path,
                    /**
                     * Answers the request.
                     * @param body - What the server sends.
                     * @returns Once the hook has taken it in.
                     */
                    answer: (body) => act(async () => resolve(body as never)),
                    /**
                     * Refuses the request.
                     * @param message - What went wrong.
                     * @returns Once the hook has taken it in.
                     */
                    fail: (message) => act(async () => reject(new Error(message))),
                });
            }),
    );
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const PARTS = 12; // Requests of one load.
/**
 * The request of one load for a path.
 * @param load - Which load, from 1.
 * @param path - How the path starts.
 * @returns The request.
 */
const find = (load: number, path: string) => {
    const found = requests.slice((load - 1) * PARTS, load * PARTS).find((request) => request.path.startsWith(path));
    if (!found) throw new Error(`Load ${load} did not ask for ${path}`);
    return found;
};
/**
 * The notes of a server that holds one note.
 * @param title - Its title, which is its id as well.
 * @returns The list.
 */
const note = (title: string) => [{ id: title, title, body: '', pinned: false }];
/**
 * Draws the hook.
 * @returns What the hook holds, as it changes.
 */
const open = () => renderHook(() => useBook()).result;

describe('useBook', () => {
    it('never lets the answer of an older load replace a newer one', async () => {
        const book = open();
        act(() => void book.current.refresh());

        await find(2, '/notes').answer(note('New'));
        await find(1, '/notes').answer(note('Old'));

        expect(book.current.data.notes).toEqual(note('New'));
    });

    it('ignores the failure of an older load', async () => {
        const book = open();
        act(() => void book.current.refresh());

        await find(1, '/notes').fail('Too late');
        expect(book.current.parts.notes).toBe('loading');
        for (const request of requests.slice(PARTS)) await request.answer([]);

        expect(book.current.parts.notes).toBe('ready');
        expect(book.current.error).toBe('');
    });

    it('shows the coming events of the day that was chosen last', async () => {
        const book = open();
        act(() => book.current.showAgendaFrom('2026-08-01'));
        act(() => book.current.showAgendaFrom('2026-09-01'));
        expect(book.current.parts.agenda).toBe('loading');

        await find(3, '/agenda?from=2026-09-01&to=2026-09-30').answer([{ title: 'September' }]);
        await find(2, '/agenda?from=2026-08-01&to=2026-08-30').answer([{ title: 'August' }]);

        expect(book.current.data.agenda).toEqual([{ title: 'September' }]);
        expect(book.current.parts.agenda).toBe('ready');
    });

    it('shows what has loaded beside a part that failed', async () => {
        const book = open();

        await find(1, '/notes').fail('No notes');
        for (const request of requests) await request.answer([]);

        expect(book.current.parts).toMatchObject({ notes: 'failed', todos: 'ready', accounts: 'ready' });
        expect(book.current.error).toBe('No notes');
    });

    it('keeps what was there when a later load fails', async () => {
        const book = open();
        for (const { path, answer } of requests) await answer(path === '/notes' ? note('Kept') : []);

        act(() => void book.current.refresh());
        for (const request of requests.slice(PARTS)) await request.fail('Offline');

        expect(book.current.data.notes).toEqual(note('Kept'));
        expect(book.current.parts.notes).toBe('ready');
        expect(book.current.error).toBe('Offline');
    });

    it('says why a change was refused once the pages are up to date', async () => {
        const book = open();
        act(() => void book.current.refresh('due: is already paid'));
        expect(book.current.error).toBe('');

        for (const request of requests.slice(PARTS)) await request.answer([]);

        expect(book.current.error).toBe('due: is already paid');
    });

    it('shows a saved entry at once, over one of the same day', async () => {
        const book = open();
        await find(1, '/journal').answer([{ date: '2026-06-15', text: 'Old' }]);

        act(() => book.current.applyEntry({ date: '2026-06-15', text: 'New' }));
        expect(book.current.data.journal).toEqual([{ date: '2026-06-15', text: 'New' }]);

        act(() => book.current.applyEntry({ date: '2026-06-15', text: '' }));
        expect(book.current.data.journal).toEqual([]);
    });

    it('does not let an answer asked for before a save undo it', async () => {
        const book = open();

        act(() => book.current.applyEntry({ date: '2026-06-15', text: 'Saved meanwhile' }));
        await find(1, '/journal').answer([{ date: '2026-06-14', text: 'Before' }]);

        expect(book.current.data.journal).toEqual([
            { date: '2026-06-14', text: 'Before' },
            { date: '2026-06-15', text: 'Saved meanwhile' },
        ]);
        expect(book.current.parts.journal).toBe('ready');
    });

    it('takes the journal of a later load over what was saved before it', async () => {
        const book = open();
        act(() => book.current.applyEntry({ date: '2026-06-15', text: 'Mine' }));

        act(() => void book.current.refresh());
        await find(2, '/journal').answer([{ date: '2026-06-15', text: 'Changed in another window' }]);

        expect(book.current.data.journal).toEqual([{ date: '2026-06-15', text: 'Changed in another window' }]);
    });

    it('loads again when midnight has passed, for the new day', () => {
        open();
        act(() => vi.advanceTimersByTime(11.9 * 60 * 60 * 1000));
        expect(requests).toHaveLength(PARTS);

        act(() => vi.advanceTimersByTime(0.2 * 60 * 60 * 1000));

        expect(requests).toHaveLength(2 * PARTS);
        expect(find(2, '/today').path).toBe('/today?date=2026-06-16');
    });

    it('loads again on coming back to the window, and not after the book has closed', () => {
        const { unmount } = renderHook(() => useBook());
        act(() => void window.dispatchEvent(new Event('focus')));
        expect(requests).toHaveLength(2 * PARTS);

        unmount();
        window.dispatchEvent(new Event('focus'));
        vi.advanceTimersByTime(48 * 60 * 60 * 1000);

        expect(requests).toHaveLength(2 * PARTS);
    });
});
