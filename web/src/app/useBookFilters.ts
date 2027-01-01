import type { DashRange } from '../book/types';
import type { TodoFilter } from '../today/todo';
import { addMonths } from '../../../shared/dates';
import { useState } from 'react';

/**
 * The filters that decide what the pages list.
 * @param today - Date of today.
 * @returns Each filter with its setter.
 */
export function useBookFilters(today: string) {
    const [selectedAccount, setSelectedAccount] = useState('all');
    const [dashRange, setDashRange] = useState<DashRange>('month');
    const [dashFrom, setDashFrom] = useState(() => `${addMonths(today, -1).slice(0, 7)}-01`);
    const [dashTo, setDashTo] = useState(today);
    const [moneyMonth, setMoneyMonth] = useState(() => today.slice(0, 7));
    const [moneyKind, setMoneyKind] = useState('all');
    const [moneyCategory, setMoneyCategory] = useState('all');
    const [noteSearch, setNoteSearch] = useState('');
    const [todoFilter, setTodoFilter] = useState<TodoFilter>('All');
    const [overviewMonth, setOverviewMonth] = useState(() => today.slice(0, 7));

    return {
        selectedAccount,
        setSelectedAccount,
        dashRange,
        setDashRange,
        dashFrom,
        setDashFrom,
        dashTo,
        setDashTo,
        moneyMonth,
        setMoneyMonth,
        moneyKind,
        setMoneyKind,
        moneyCategory,
        setMoneyCategory,
        noteSearch,
        setNoteSearch,
        todoFilter,
        setTodoFilter,
        overviewMonth,
        setOverviewMonth,
    };
}

/**
 * The filters and their setters.
 */
export type BookFilters = ReturnType<typeof useBookFilters>;
