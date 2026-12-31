import type { BookData } from '../book/types';
import type { Currency } from '../../../shared/money';
import { type Dispatch, type RefObject, type SetStateAction, useRef, useState } from 'react';
import type { Due } from '../../../shared/budget';
import type { Profile, WorkspaceMeta } from '../profiles';
import type { Question } from '../ConfirmDialog';
import { api } from '../api';
import { flushSync } from 'react-dom';
import { holdRowFocus } from '../focus';
import { localDate } from '../../../shared/dates';

/**
 * What the changes to the journal need.
 */
export type ActionContext = {
    refresh: (refusal?: string) => Promise<void>;
    isKeyboardUsedRef: RefObject<boolean>;
    setOpenProfileDd: Dispatch<SetStateAction<boolean>>;
    setQuestion: Dispatch<SetStateAction<Question | null>>;
    activeProfile: Profile;
    data: BookData;
    meta: WorkspaceMeta;
    updateMeta: (updater: (prev: WorkspaceMeta) => WorkspaceMeta) => void;
};

/**
 * Saves the changes that the pages ask for, one at a time for each thing.
 * @param context - The book and what to tell afterwards.
 * @returns What was said last, and the changes.
 */
export function useBookActions(context: ActionContext) {
    const { refresh, isKeyboardUsedRef, setOpenProfileDd, setQuestion, activeProfile, data, meta, updateMeta } =
        context;
    const [notice, setNotice] = useState('');
    const runningRef = useRef(new Set<string>());

    // CRUD action handlers
    /**
     * Saves a change and loads the pages again, also when it was refused, since another window may have been first.
     * A second press on the same thing is ignored until that is done.
     * @param key - What is being changed.
     * @param change - Sends the change.
     * @param done - What to say afterwards.
     * @returns Whether it was saved.
     */
    const runAction = async (key: string, change: () => Promise<unknown>, done = '') => {
        if (runningRef.current.has(key)) return false;
        runningRef.current.add(key);
        setNotice('');
        const keepRow = holdRowFocus();
        let failure = '';
        try {
            await change();
        } catch (err) {
            failure = (err as Error).message;
        }
        await refresh(failure);
        // Drawn at once, because the focus can move only to what is there.
        flushSync(() => setNotice(failure ? '' : done));
        if (isKeyboardUsedRef.current) keepRow();
        runningRef.current.delete(key);
        return !failure;
    };

    const sampleDataPath = () => `/data/sample?date=${localDate(new Date())}`;

    // Without "replace" the server refuses when another window has added something in the meantime.
    const handleLoadSample = () => {
        void runAction('data', () => api(sampleDataPath(), 'POST'));
    };

    const handleResetSample = () => {
        setQuestion({
            text: 'Replace everything in this journal with sample data?',
            yes: 'Replace everything',
            no: 'Cancel',
            onYes: () => void runAction('data', () => api(`${sampleDataPath()}&replace=true`, 'POST')),
        });
    };

    const handleClearWorkspace = () => {
        setOpenProfileDd(false);
        setQuestion({
            text: `Delete everything in ${activeProfile.name}?`,
            yes: 'Delete everything',
            no: 'Cancel',
            onYes: () => void runAction('data', () => api('/data', 'DELETE'), 'Everything was deleted'),
        });
    };

    const handleChangeCurrency = (currency: Currency) => {
        setOpenProfileDd(false);
        void runAction('currency', () => api('/settings', 'PUT', { currency }));
    };

    const handleMarkBillPaid = (bill: Due) => {
        void runAction(`pay ${bill.recurringId} ${bill.due}`, () =>
            api('/transactions', 'POST', {
                date: localDate(new Date()),
                kind: bill.kind,
                amount: bill.amount,
                accountId: bill.accountId,
                category: bill.category,
                note: bill.name,
                recurringId: bill.recurringId,
                due: bill.due,
            }),
        );
    };

    const handleReorderNote = (draggedId: string, targetId: string | null, targetPinned: boolean) => {
        const dragged = data.notes.find((n) => n.id === draggedId);
        if (!dragged) return;
        const orderIndex = new Map(meta.noteOrder.map((id, i) => [id, i]));
        const ids = [...data.notes]
            .sort((a, b) => (orderIndex.get(a.id) ?? 9999) - (orderIndex.get(b.id) ?? 9999))
            .map((n) => n.id)
            .filter((id) => id !== draggedId);
        if (targetId && ids.includes(targetId)) {
            ids.splice(ids.indexOf(targetId), 0, draggedId);
        } else {
            ids.push(draggedId);
        }
        updateMeta((m) => ({ ...m, noteOrder: ids }));
        if (dragged.pinned !== targetPinned) {
            void runAction(`pin ${dragged.id}`, () => api(`/notes/${dragged.id}`, 'PATCH', { pinned: targetPinned }));
        }
    };

    return {
        notice,
        runAction,
        handleLoadSample,
        handleResetSample,
        handleClearWorkspace,
        handleChangeCurrency,
        handleMarkBillPaid,
        handleReorderNote,
    };
}
