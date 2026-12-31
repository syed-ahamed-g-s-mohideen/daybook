import { useCallback, useEffect, useRef, useState } from 'react';
import { addDays, localDate } from '../../shared/dates';
import { api } from './api';
import type { BookData, BookPart, BookParts } from './BookSpreads';

const PARTS: { part: BookPart; path: (today: string) => string }[] = [
    { part: 'settings', path: () => '/settings' },
    { part: 'todayData', path: (today) => `/today?date=${today}` },
    { part: 'accounts', path: () => '/accounts' },
    { part: 'transactions', path: () => '/transactions' },
    { part: 'recurring', path: () => '/recurring' },
    { part: 'todos', path: () => '/todos' },
    { part: 'checklists', path: () => '/checklists' },
    { part: 'events', path: () => '/events' },
    { part: 'agenda', path: (today) => `/agenda?from=${today}&to=${addDays(today, 30)}` },
    { part: 'notes', path: () => '/notes' },
    { part: 'yearSummary', path: (today) => `/summary/year?year=${today.slice(0, 4)}` },
];

const NEW_DAY_CHECK = 30_000; // how often to see whether midnight has passed, in milliseconds

/**
 * Creates the book as it is before anything has loaded. The pages look at the state of each part first, so none of
 * these empty lists and zeros is ever shown as if it were true.
 * @param today - Current ISO date string.
 * @returns A book without entries.
 */
function emptyBook(today: string): BookData {
    return {
        today,
        settings: { currency: 'INR' },
        todayData: { date: today, empty: false, tasks: [], events: [], payments: [], overdue: [], spent: 0, income: 0 },
        accounts: [],
        transactions: [],
        recurring: [],
        todos: [],
        checklists: [],
        events: [],
        agenda: [],
        notes: [],
        yearSummary: {
            year: today.slice(0, 4),
            months: [],
            income: 0,
            expense: 0,
            net: 0,
            stillToPay: 0,
            recurringPerYear: 0,
            recurringPerMonth: 0,
        },
    };
}

const ALL_LOADING = Object.fromEntries(PARTS.map(({ part }) => [part, 'loading'])) as BookParts;

/**
 * Loads every part of the book on its own, so that one failure does not hide the others. It loads again when the
 * person comes back to the window and when a new day starts.
 * @returns The book, the state of each part, the last failure, and ways to load again and to set the failure.
 */
export function useBook() {
    const [data, setData] = useState(() => emptyBook(localDate(new Date())));
    const [parts, setParts] = useState(ALL_LOADING);
    const [error, setError] = useState('');
    const latest = useRef(0);
    const day = useRef(data.today);

    /**
     * Loads everything. Answers can arrive out of order, so only the newest request may change the pages.
     * @param refusal - Why the change before it was refused, to show once the pages are up to date.
     */
    const refresh = useCallback(async (refusal = '') => {
        const request = ++latest.current;
        const today = localDate(new Date());
        day.current = today;
        let failure = '';

        await Promise.all(
            PARTS.map(async ({ part, path }) => {
                try {
                    const answer = await api<BookData[typeof part]>(path(today));
                    if (request !== latest.current) return;
                    setData((book) => ({ ...book, today, [part]: answer }));
                    setParts((states) => (states[part] === 'ready' ? states : { ...states, [part]: 'ready' }));
                } catch (problem) {
                    if (request !== latest.current) return;
                    failure ||= (problem as Error).message;
                    // What has loaded before stays on the page.
                    setParts((states) => (states[part] === 'ready' ? states : { ...states, [part]: 'failed' }));
                }
            }),
        );

        if (refusal || request === latest.current) setError(refusal || failure);
    }, []);

    useEffect(() => {
        const again = () => void refresh();
        const onNewDay = setInterval(() => {
            if (localDate(new Date()) !== day.current) again();
        }, NEW_DAY_CHECK);

        again();
        window.addEventListener('focus', again);
        return () => {
            clearInterval(onNewDay);
            window.removeEventListener('focus', again);
        };
    }, [refresh]);

    return { data, parts, error, setError, refresh };
}
