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
        onRetry: () => void refresh(),
        meta,
        profileName: activeProfile.name,
        subPages,
        onSubPageTurn: handleSubPageTurn,
        agendaFrom,
        onChangeAgendaFrom: (iso) => {
            const from = iso === today ? '' : iso;
            setAgendaFrom(from);
            setSubPages((prev) => ({ ...prev, schedule: 0 }));
            showAgendaFrom(from);
        },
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
        onDeleteRecurring: (id) => void runAction(`delete ${id}`, () => api(`/recurring/${id}`, 'DELETE')),
        onToggleTask: (todo) =>
            void runAction(`tick ${todo.id}`, () => api(`/todos/${todo.id}`, 'PATCH', { done: !todo.done })),
        onDeleteTask: (id) => void runAction(`delete ${id}`, () => api(`/todos/${id}`, 'DELETE')),
        onSave: runAction,
        onDeleteEvent: (id) => void runAction(`delete ${id}`, () => api(`/events/${id}`, 'DELETE')),
        onToggleNotePin: (note) =>
            void runAction(`pin ${note.id}`, () => api(`/notes/${note.id}`, 'PATCH', { pinned: !note.pinned })),
        onDeleteNote: (id) => void runAction(`delete ${id}`, () => api(`/notes/${id}`, 'DELETE')),
        onReorderNote: handleReorderNote,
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
        onChangeMoneyMonth: (ym) => {
            setMoneyMonth(ym);
            setSubPages((s) => ({ ...s, money: 0 }));
        },
        moneyKind,
        onChangeMoneyKind: (k) => {
            setMoneyKind(k);
            setSubPages((s) => ({ ...s, money: 0 }));
        },
        moneyCategory,
        onChangeMoneyCategory: (c) => {
            setMoneyCategory(c);
            setSubPages((s) => ({ ...s, money: 0 }));
        },
        noteSearch,
        onChangeNoteSearch: (q) => {
            setNoteSearch(q);
            setSubPages((s) => ({ ...s, pinnedNotes: 0, notes: 0 }));
        },
    });

    return { spread, setMoneyMonth };
}
