import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { JournalEntry } from '../../../shared/schemas';
import { createSaver, type Sent } from '../../../web/src/utils/entrySaver';

const PAUSE = 800;
const DAY = '2026-06-10';

type Request = { workspace: string; entry: JournalEntry; answer: () => void; fail: () => void };

let requests: Request[];
let heard: (Sent | undefined)[];
let reader: string; // who is signed in

beforeEach(() => {
    requests = [];
    heard = [];
    reader = 'Asha';
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

/**
 * Makes a saver whose requests the test answers by hand.
 * @returns The saver.
 */
function saverByHand() {
    const saver = createSaver(
        (workspace, entry) =>
            new Promise<void>((resolve, reject) => {
                requests.push({
                    workspace,
                    entry,
                    answer: resolve,
                    /**
                     * Refuses the request.
                     * @returns Nothing.
                     */
                    fail: () => reject(new Error('Offline')),
                });
            }),
        PAUSE,
        () => reader,
    );
    saver.subscribe((sent) => heard.push(sent));
    return saver;
}

/**
 * Lets the saver take in the answers.
 * @returns Once it has.
 */
const settle = () => vi.advanceTimersByTimeAsync(0);

/**
 * The entries that were sent.
 * @returns Their words.
 */
const sentTexts = () => requests.map((request) => request.entry.text);

describe('createSaver', () => {
    // Test Description: typing waits for a pause, then only the newest words go.
    it('sends the newest words once, after a pause', async () => {
        const saver = saverByHand();
        saver.edit('home', DAY, { text: 'He' });
        await vi.advanceTimersByTimeAsync(PAUSE - 1);
        saver.edit('home', DAY, { text: 'Hello' });
        await vi.advanceTimersByTimeAsync(PAUSE - 1);
        expect(requests).toEqual([]);
        expect(saver.read('home', DAY)).toMatchObject({ state: 'saving', draft: { text: 'Hello' } });

        await vi.advanceTimersByTimeAsync(1);
        requests[0].answer();
        await settle();

        expect(requests).toMatchObject([{ workspace: 'home', entry: { date: DAY, text: 'Hello' } }]);
        expect(heard).toContainEqual({ workspace: 'home', entry: { date: DAY, text: 'Hello' } });
        expect(saver.read('home', DAY)?.state).toBe('saved');
        expect(saver.isUnsaved()).toBe(false);
    });

    // Test Description: words typed while a request is on its way follow it, and are not saved before they arrive.
    it('keeps one request at a time and then sends what was typed meanwhile', async () => {
        const saver = saverByHand();
        saver.edit('home', DAY, { text: 'One' });
        await vi.advanceTimersByTimeAsync(PAUSE);
        saver.edit('home', DAY, { text: 'One two' });
        await vi.advanceTimersByTimeAsync(PAUSE);
        void saver.flush();
        expect(sentTexts()).toEqual(['One']);

        requests[0].answer();
        await settle();
        expect(sentTexts()).toEqual(['One', 'One two']);
        expect(saver.read('home', DAY)?.state).toBe('saving');

        requests[1].answer();
        await settle();
        await vi.advanceTimersByTimeAsync(PAUSE);
        expect(sentTexts()).toEqual(['One', 'One two']);
        expect(saver.read('home', DAY)?.state).toBe('saved');
    });

    // Test Description: a day keeps its words and the reason when the server refuses, and can be sent again.
    it('keeps what could not be saved until it is sent again', async () => {
        const saver = saverByHand();
        saver.edit('home', DAY, { text: 'Keep', mood: 'good' });
        await vi.advanceTimersByTimeAsync(PAUSE);
        requests[0].fail();
        await settle();

        expect(saver.failed('home')).toMatchObject([
            { date: DAY, problem: 'Offline', draft: { text: 'Keep', mood: 'good' } },
        ]);
        expect(saver.failed('work')).toEqual([]);
        expect(saver.isUnsaved()).toBe(true);

        void saver.flush('home');
        expect(saver.read('home', DAY)?.state).toBe('saving');
        requests[1].answer();
        await settle();

        expect(saver.failed('home')).toEqual([]);
        expect(sentTexts()).toEqual(['Keep', 'Keep']);
    });

    // Test Description: every day goes to the profile it was typed in, and a flush can be limited to one.
    it('flushes only the profile asked for, without waiting for the pause', async () => {
        const saver = saverByHand();
        saver.edit('home', DAY, { text: 'Home' });
        saver.edit('work', DAY, { text: 'Work' });

        void saver.flush('work');
        expect(requests).toMatchObject([{ workspace: 'work', entry: { text: 'Work' } }]);

        void saver.flush();
        expect(requests).toMatchObject([{ workspace: 'work' }, { workspace: 'home' }]);
    });

    // Test Description: replacing the data waits for the words on their way, and they do not come back after it.
    it('sends what is waiting before a replacement, then forgets it', async () => {
        const saver = saverByHand();
        const change = vi.fn(() => Promise.resolve());
        saver.edit('home', DAY, { text: 'Typed' });
        saver.edit('work', DAY, { text: 'Other' });

        const replaced = saver.replace('home', change);
        expect(change).not.toHaveBeenCalled();
        requests[0].answer();
        await replaced;

        expect(change).toHaveBeenCalledOnce();
        expect(saver.read('home', DAY)).toBeUndefined();
        expect(saver.read('work', DAY)).toBeDefined();
    });

    // Test Description: a replacement that fails loses nothing.
    it('keeps the words when the replacement fails', async () => {
        const saver = saverByHand();
        saver.edit('home', DAY, { text: 'Typed' });

        const replaced = saver.replace('home', () => Promise.reject(new Error('No')));
        requests[0].answer();

        await expect(replaced).rejects.toThrow('No');
        expect(saver.read('home', DAY)).toMatchObject({ state: 'saved' });
    });

    // Test Description: words not yet sent during a replacement are dropped; words on their way still arrive.
    it('drops what is still waiting and reports what the server takes', async () => {
        const saver = saverByHand();
        const release: (() => void)[] = [];
        const replaced = saver.replace('home', () => new Promise<void>((resolve) => void release.push(resolve)));
        await settle();
        saver.edit('home', DAY, { text: 'On its way' });
        await vi.advanceTimersByTimeAsync(PAUSE);
        saver.edit('home', '2026-06-09', { text: 'Waiting' });
        release[0]();
        await replaced;

        requests[0].answer();
        await vi.advanceTimersByTimeAsync(PAUSE);

        expect(sentTexts()).toEqual(['On its way']);
        expect(heard).toContainEqual({ workspace: 'home', entry: { date: DAY, text: 'On its way' } });
        expect(saver.isUnsaved()).toBe(false);
    });

    // Test Description: what one person could not save is not shown to the next, nor put in that book.
    it('keeps the words of one account from the next one', async () => {
        const saver = saverByHand();
        saver.edit('home', DAY, { text: 'Private' });
        await vi.advanceTimersByTimeAsync(PAUSE);
        requests[0].fail();
        await settle();
        saver.edit('home', '2026-06-09', { text: 'Not sent yet' });

        reader = 'Ben';
        await vi.advanceTimersByTimeAsync(PAUSE);
        await saver.flush();

        expect(saver.read('home', DAY)).toBeUndefined();
        expect(saver.failed('home')).toEqual([]);
        expect(saver.isUnsaved()).toBe(false);
        expect(sentTexts()).toEqual(['Private']);

        reader = 'Asha';
        void saver.flush();
        expect(sentTexts()).toEqual(['Private', 'Private', 'Not sent yet']);
    });

    // Test Description: a listener that has stopped hears nothing more.
    it('stops telling a listener that unsubscribes', () => {
        const saver = saverByHand();
        const listener = vi.fn();
        saver.subscribe(listener)();

        saver.edit('home', DAY, { text: 'x' });

        expect(listener).not.toHaveBeenCalled();
    });
});
