import { useCallback, useEffect, useRef, useState } from 'react';
import { addDays, localDate } from '../../shared/dates';
import { api } from './api';
import type { BookData, BookPart, BookParts } from './book/types';

const AGENDA_DAYS = 30; // the first day counts as well

const PARTS: { part: BookPart; path: (today: string, agendaFrom: string) => string }[] = [
    {
        part: 'settings',
        /**
         * Address of the settings.
         * @returns The path.
         */
        path: () => '/settings',
    },
    {
        part: 'todayData',
        /**
         * Address of what is due today.
         * @param today - Date of today.
         * @returns The path.
         */
        path: (today) => `/today?date=${today}`,
    },
    {
        part: 'accounts',
        /**
         * Address of the accounts.
         * @returns The path.
         */
        path: () => '/accounts',
    },
    {
        part: 'transactions',
        /**
         * Address of the ledger.
         * @returns The path.
         */
        path: () => '/transactions',
    },
    {
        part: 'recurring',
        /**
         * Address of the recurring rules.
         * @returns The path.
         */
        path: () => '/recurring',
    },
    {
        part: 'todos',
        /**
         * Address of the tasks.
         * @returns The path.
         */
        path: () => '/todos',
    },
    {
        part: 'checklists',
        /**
         * Address of the checklists.
         * @returns The path.
         */
        path: () => '/checklists',
    },
    {
        part: 'events',
        /**
         * Address of the events.
         * @returns The path.
         */
        path: () => '/events',
    },
    {
        part: 'agenda',
        /**
         * Address of the agenda from the day chosen.
         * @param _ - Date of today, not used.
         * @param from - Day the agenda starts.
         * @returns The path.
         */
        path: (_, from) => `/agenda?from=${from}&to=${addDays(from, AGENDA_DAYS - 1)}`,
    },
    {
        part: 'notes',
        /**
         * Address of the notes.
         * @returns The path.
         */
        path: () => '/notes',
    },
    {
        part: 'yearSummary',
        /**
         * Address of the sums of this year.
         * @param today - Date of today.
         * @returns The path.
         */
        path: (today) => `/summary/year?year=${today.slice(0, 4)}`,
    },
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
 * @returns The book, the state of each part, the last failure, and ways to load again, to set the failure and to move the
 * list of coming events.
 */
export function useBook() {
    const [data, setData] = useState(() => emptyBook(localDate(new Date())));
    const [parts, setParts] = useState(ALL_LOADING);
    const [error, setError] = useState('');
    const latest = useRef(0);
    const day = useRef(data.today);
    const agendaFrom = useRef(''); // empty while it follows today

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
                    const answer = await api<BookData[typeof part]>(path(today, agendaFrom.current || today));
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
        /**
         * Loads the book again, without waiting for it.
         * @returns Nothing.
         */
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

    /**
     * Lists the coming events from another day on.
     * @param from - First day, or an empty text for today.
     */
    const showAgendaFrom = (from: string) => {
        agendaFrom.current = from;
        setParts((states) => ({ ...states, agenda: 'loading' }));
        void refresh();
    };

    return { data, parts, error, setError, refresh, showAgendaFrom };
}
