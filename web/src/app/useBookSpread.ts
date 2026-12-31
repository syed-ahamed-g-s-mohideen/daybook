import type { DashRange, SpreadProps, SubPagesState } from '../book/types';
import { type Dispatch, type SetStateAction, useState } from 'react';
import type { ModalRequest } from '../modal/types';
import type { Profile } from '../profiles';
import { addMonths } from '../../../shared/dates';
import { api } from '../api';
import { needsAccounts } from './viewport';
import { useBookActions } from './useBookActions';
import { useChapterSpread } from '../book/useChapterSpread';

/**
 * What the pages of the open chapter are made from.
 */
export type SpreadContext = Pick<
    SpreadProps,
    'tabIndex' | 'mode' | 'data' | 'parts' | 'meta' | 'subPages' | 'onSubPageTurn'
> &
    ReturnType<typeof useBookActions> & {
        activeProfile: Profile;
        today: string;
        refresh: (refusal?: string) => Promise<void>;
        showAgendaFrom: (from: string) => void;
        setSubPages: Dispatch<SetStateAction<SubPagesState>>;
        setOpenProfileDd: Dispatch<SetStateAction<boolean>>;
        setError: Dispatch<SetStateAction<string>>;
        setModalReq: Dispatch<SetStateAction<ModalRequest | null>>;
    };

/**
 * Keeps the filters of the pages and makes the two pages of the open chapter.
 * @param context - The book, and the changes that the pages can ask for.
 * @returns The pages, and a way to show the ledger of another month.
 */
export function useBookSpread(context: SpreadContext) {
    const { mode, data, parts, meta, subPages, activeProfile, today, refresh, showAgendaFrom } = context;
    const { setSubPages, setOpenProfileDd, setError, setModalReq, runAction } = context;
    const { handleLoadSample, handleMarkBillPaid, handleReorderNote } = context;
    const { tabIndex: displayedIdx, onSubPageTurn: handleSubPageTurn } = context;
    const [agendaFrom, setAgendaFrom] = useState('');
    const [selectedAccount, setSelectedAccount] = useState('all');
    const [dashRange, setDashRange] = useState<DashRange>('month');
    const [dashFrom, setDashFrom] = useState(() => `${addMonths(today, -1).slice(0, 7)}-01`);
    const [dashTo, setDashTo] = useState(today);
    const [moneyMonth, setMoneyMonth] = useState(() => today.slice(0, 7));
    const [moneyKind, setMoneyKind] = useState('all');
    const [moneyCategory, setMoneyCategory] = useState('all');
    const [noteSearch, setNoteSearch] = useState('');

    const spread = useChapterSpread({
        tabIndex: displayedIdx,
        mode,
        data,
        parts,
        /**
         * Loads again what failed.
         * @returns Nothing.
         */
        onRetry: () => void refresh(),
        meta,
        profileName: activeProfile.name,
        subPages,
        onSubPageTurn: handleSubPageTurn,
        agendaFrom,
        /**
         * Starts the agenda at another day.
         * @param iso - The day. Today is kept as no choice.
         */
        onChangeAgendaFrom: (iso) => {
            const from = iso === today ? '' : iso;
            setAgendaFrom(from);
            setSubPages((prev) => ({ ...prev, schedule: 0 }));
            showAgendaFrom(from);
        },
        /**
         * Opens a form, unless it needs accounts that did not load.
         * @param req - Which form, and what it edits.
         */
        onOpenModal: (req) => {
            setOpenProfileDd(false);
            if (needsAccounts(req) && parts.accounts === 'failed') {
                setError('Your accounts could not be loaded. Press Retry, then try again.');
                return;
            }
            setModalReq(req);
        },
        onLoadSample: handleLoadSample,
        onMarkBillPaid: handleMarkBillPaid,
        /**
         * Removes a recurring rule at once.
         * @param id - Which one.
         * @returns Nothing.
         */
        onDeleteRecurring: (id) => void runAction(`delete ${id}`, () => api(`/recurring/${id}`, 'DELETE')),
        /**
         * Ticks a task, or clears its tick.
         * @param todo - The task.
         * @returns Nothing.
         */
        onToggleTask: (todo) =>
            void runAction(`tick ${todo.id}`, () => api(`/todos/${todo.id}`, 'PATCH', { done: !todo.done })),
        /**
         * Removes a task at once.
         * @param id - Which one.
         * @returns Nothing.
         */
        onDeleteTask: (id) => void runAction(`delete ${id}`, () => api(`/todos/${id}`, 'DELETE')),
        onSave: runAction,
        /**
         * Removes an event at once.
         * @param id - Which one.
         * @returns Nothing.
         */
        onDeleteEvent: (id) => void runAction(`delete ${id}`, () => api(`/events/${id}`, 'DELETE')),
        /**
         * Pins a note, or unpins it.
         * @param note - The note.
         * @returns Nothing.
         */
        onToggleNotePin: (note) =>
            void runAction(`pin ${note.id}`, () => api(`/notes/${note.id}`, 'PATCH', { pinned: !note.pinned })),
        /**
         * Removes a note at once.
         * @param id - Which one.
         * @returns Nothing.
         */
        onDeleteNote: (id) => void runAction(`delete ${id}`, () => api(`/notes/${id}`, 'DELETE')),
        onReorderNote: handleReorderNote,
        /**
         * Removes an entry of the ledger at once.
         * @param id - Which one.
         * @returns Nothing.
         */
        onDeleteTransaction: (id) => void runAction(`delete ${id}`, () => api(`/transactions/${id}`, 'DELETE')),
        selectedAccount,
        onSelectAccount: setSelectedAccount,
        dashRange,
        onChangeDashRange: setDashRange,
        dashFrom,
        dashTo,
        onChangeDashFrom: setDashFrom,
        onChangeDashTo: setDashTo,
        moneyMonth,
        /**
         * Shows the ledger of another month, from its first page.
         * @param ym - The month, as YYYY-MM.
         */
        onChangeMoneyMonth: (ym) => {
            setMoneyMonth(ym);
            setSubPages((s) => ({ ...s, money: 0 }));
        },
        moneyKind,
        /**
         * Changes the kind filter of the ledger, and goes back to its first page.
         * @param k - The kind chosen.
         */
        onChangeMoneyKind: (k) => {
            setMoneyKind(k);
            setSubPages((s) => ({ ...s, money: 0 }));
        },
        moneyCategory,
        /**
         * Changes the category filter of the ledger, and goes back to its first page.
         * @param c - The category chosen.
         */
        onChangeMoneyCategory: (c) => {
            setMoneyCategory(c);
            setSubPages((s) => ({ ...s, money: 0 }));
        },
        noteSearch,
        /**
         * Searches the notes, and goes back to the first page of each list.
         * @param q - The words searched for.
         */
        onChangeNoteSearch: (q) => {
            setNoteSearch(q);
            setSubPages((s) => ({ ...s, pinnedNotes: 0, notes: 0 }));
        },
    });

    return { spread, setMoneyMonth };
}
