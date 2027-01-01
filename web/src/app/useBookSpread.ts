import type { SpreadProps, SubPagesState } from '../book/types';
import type { BookFilters } from './useBookFilters';
import { type Dispatch, type SetStateAction, useState } from 'react';
import type { ModalRequest } from '../modal/types';
import type { Profile } from '../profiles';
import { api } from '../api';
import { needsAccounts } from './viewport';
import { useBookActions } from './useBookActions';
import { useChapterSpread } from '../book/useChapterSpread';

/**
 * What the pages of the open chapter are made from.
 */
export type SpreadContext = Pick<
    SpreadProps,
    'tabIndex' | 'mode' | 'data' | 'parts' | 'journal' | 'meta' | 'subPages' | 'onSubPageTurn' | 'sheet' | 'sheetCount'
> &
    BookFilters &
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
 * Makes the two pages of the open chapter.
 * @param context - The book and its actions.
 * @returns The pages.
 */
export function useBookSpread(context: SpreadContext) {
    const { mode, data, parts, meta, subPages, activeProfile, today, refresh, showAgendaFrom } = context;
    const { setSubPages, setOpenProfileDd, setError, setModalReq, runAction } = context;
    const { handleLoadSample, handleMarkBillPaid, handleReorderNote } = context;
    const { tabIndex: displayedIdx, onSubPageTurn: handleSubPageTurn } = context;
    const { selectedAccount, setSelectedAccount, dashRange, setDashRange, dashFrom, setDashFrom } = context;
    const { dashTo, setDashTo, moneyMonth, setMoneyMonth, moneyKind, setMoneyKind } = context;
    const { moneyCategory, setMoneyCategory, noteSearch, setNoteSearch, todoFilter, setTodoFilter } = context;
    const { overviewMonth, setOverviewMonth, sheet, sheetCount } = context;
    const [agendaFrom, setAgendaFrom] = useState('');
    return useChapterSpread({
        sheet,
        sheetCount,
        todoFilter,
        setTodoFilter,
        overviewMonth,
        setOverviewMonth,
        tabIndex: displayedIdx,
        mode,
        data,
        parts,
        journal: context.journal,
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
         * @param iso - The day chosen.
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
         * Filters the ledger by kind.
         * @param k - The kind chosen.
         */
        onChangeMoneyKind: (k) => {
            setMoneyKind(k);
            setSubPages((s) => ({ ...s, money: 0 }));
        },
        moneyCategory,
        /**
         * Filters the ledger by category.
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
}
