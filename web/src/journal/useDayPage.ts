import type { useBook } from '../useBook';
import { useEffect, useRef, useState } from 'react';
import { localDate } from '../../../shared/dates';
import { api } from '../api';
import { signedInAs } from '../scope';
import { createSaver, type Draft } from '../utils/entrySaver';

const PAUSE = 800; // Milliseconds after the last key.

/**
 * Outlives the pages, so that words survive a turn or a change of profile.
 * @param workspace - Id of the profile that the entry belongs to.
 * @param entry - The day, its words and mood.
 * @param account - Who wrote it.
 * @returns The server's answer.
 */
export const saver = createSaver(
    (workspace, { date, ...draft }, account) =>
        api(`/journal/${date}`, 'PUT', draft, { workspace, account, keepalive: true }),
    PAUSE,
    () => signedInAs().username,
);

/**
 * The day that Journal shows, and what can be done with it.
 */
export type DayPage = ReturnType<typeof useDayPage>;

/**
 * Keeps the day that Journal shows and saves what is written there.
 * @param workspace - Id of the open profile.
 * @param book - The loaded book.
 * @returns The day and its actions.
 */
export function useDayPage(workspace: string, book: ReturnType<typeof useBook>) {
    const [chosen, setChosen] = useState(''); // Empty follows today.
    const [, setRedraws] = useState(0);
    const wantsFocus = useRef(false);
    /**
     * Draws the page again.
     * @returns Nothing.
     */
    const redraw = () => setRedraws((count) => count + 1);
    const today = book.data.today;
    const date = chosen || today;

    useEffect(() =>
        saver.subscribe((sent) => {
            if (sent?.workspace === workspace) {
                book.applyEntry(sent.entry);
                // The book may have become empty, or stopped being empty.
                if (!sent.entry.text || book.data.todayData.empty) void book.refresh();
            }
            redraw();
        }),
    );

    useEffect(() => {
        /**
         * Sends what is waiting as the page is left or hidden.
         * @returns Nothing.
         */
        const send = () => void saver.flush();
        /**
         * Asks before closing while words are not saved.
         * @param ev - The closing of the page.
         */
        const ask = (ev: BeforeUnloadEvent) => {
            if (saver.isUnsaved()) ev.preventDefault();
            send();
        };
        window.addEventListener('beforeunload', ask);
        window.addEventListener('pagehide', send);
        document.addEventListener('visibilitychange', send);
        return () => {
            window.removeEventListener('beforeunload', ask);
            window.removeEventListener('pagehide', send);
            document.removeEventListener('visibilitychange', send);
        };
    }, []);

    const typed = saver.read(workspace, date);
    const source: Draft =
        typed && typed.state !== 'saved'
            ? typed.draft
            : (book.data.journal.find((item) => item.date === date) ?? { text: '' });
    const entry: Draft = { text: source.text, mood: source.mood };

    /**
     * Goes to another day.
     * @param next - The day.
     */
    const show = (next: string) => {
        void saver.flush(workspace);
        setChosen(next === today ? '' : next);
    };

    return {
        date,
        entry,
        state: typed?.state,
        failed: saver.failed(workspace),
        show,
        /**
         * Goes to a day picked from the list, and moves focus to its heading.
         * @param next - The day.
         */
        open(next: string) {
            wantsFocus.current = true;
            show(next);
            redraw();
        },
        /**
         * Takes the focus once the heading is there.
         * @param node - The heading.
         */
        headingRef(node: HTMLHeadingElement | null) {
            if (node && wantsFocus.current) {
                wantsFocus.current = false;
                node.focus();
            }
        },
        /**
         * Changes the words or the mood of the day.
         * @param change - What is new.
         */
        write(change: Partial<Draft>) {
            saver.edit(workspace, date, { ...entry, ...change });
        },
        /**
         * Keeps the day while it is written on, even past midnight.
         */
        hold() {
            setChosen(date);
        },
        /**
         * Saves, and lets the page follow today again.
         */
        release() {
            void saver.flush(workspace);
            setChosen((day) => (day === localDate(new Date()) ? '' : day));
        },
        /**
         * Sends again what could not be saved.
         * @returns Nothing.
         */
        retry: () => void saver.flush(workspace),
    };
}
