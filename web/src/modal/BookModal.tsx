import type { Account } from '../../../shared/schemas';
import { ApiError } from '../api';
import { ConfirmDialog } from '../ConfirmDialog';
import { type FormEvent, type KeyboardEvent, useLayoutEffect, useRef, useState } from 'react';
import type { ModalRequest } from './types';
import type { WorkspaceMeta } from '../profiles';
import { localDate } from '../../../shared/dates';
import { useBillForm } from './BillForm';
import { useEventForm } from './EventForm';
import { useNoteForm } from './NoteForm';
import { useProfileForm } from './ProfileForm';
import { useTaskForm } from './TaskForm';
import { useTransactionForm } from './TransactionForm';

/**
 * Renders the book-themed entry modal dialog (Transaction, Recurring Bill, Task, Event, Sticker Note, or New Profile).
 * @param props - Active modal request, accounts, custom categories, metadata, and completion callbacks.
 * @param props.request - Which form, and what it edits.
 * @param props.accounts - Accounts to choose from.
 * @param props.extraCategories - Categories the user made.
 * @param props.meta - What this profile stores in the browser.
 * @param props.onUpdateMeta - Changes what the profile stores.
 * @param props.onCreateProfile - Makes a profile.
 * @param props.onSaved - Runs after a save, with what to say.
 * @param props.onClose - Closes the form.
 * @returns Modal dialog overlay.
 */
export function BookModal({
    request,
    accounts,
    extraCategories,
    meta,
    onUpdateMeta,
    onCreateProfile,
    onSaved,
    onClose,
}: {
    request: ModalRequest;
    accounts: Account[];
    extraCategories: string[];
    meta: WorkspaceMeta;
    onUpdateMeta: (updater: (prev: WorkspaceMeta) => WorkspaceMeta) => void;
    onCreateProfile: (name: string, icon: string) => void;
    onSaved: (createdDate?: string) => Promise<void>;
    onClose: () => void;
}) {
    const today = localDate(new Date());
    const isEdit = 'editing' in request && Boolean(request.editing);
    const [openDd, setOpenDd] = useState<string | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const isSaving = useRef(false); // known at once, while "busy" is known only after the next drawing
    const [asking, setAsking] = useState(false);
    // The entry was deleted in another window while it was being edited, so it can only be saved as a new one.
    const [isGone, setIsGone] = useState(false);

    /**
     * Opens one drop-down of the form, or closes it when it is open.
     * @param key - Which one.
     * @returns Nothing.
     */
    const toggleDd = (key: string) => setOpenDd((cur) => (cur === key ? null : key));

    const shared = {
        request,
        today,
        accounts,
        extraCategories,
        meta,
        onUpdateMeta,
        onCreateProfile,
        onSaved,
        onClose,
        openDd,
        setOpenDd,
        toggleDd,
        setError,
        isGone,
    };
    // Every form keeps its own fields, and the request says which one is shown.
    const forms = {
        tx: useTransactionForm(shared),
        bill: useBillForm(shared),
        task: useTaskForm(shared),
        ev: useEventForm(shared),
        note: useNoteForm(shared),
        profile: useProfileForm(shared),
    };
    const form = forms[request.type];

    const fields = JSON.stringify(form.fields);
    const [firstFields] = useState(fields);

    /**
     * Closes the form, after asking when something was typed.
     */
    const askToClose = () => {
        if (isGone || fields !== firstFields) setAsking(true);
        else onClose();
    };

    const dialog = useRef<HTMLDialogElement>(null);
    const opener = useRef<HTMLElement>(null); // button of the list or calendar that is open, or was open last

    // The browser keeps the focus inside, and gives it back to the button that opened the dialog.
    useLayoutEffect(() => {
        const element = dialog.current!;
        element.showModal();
        element.querySelector<HTMLElement>('form input, form textarea')!.focus();
        return () => element.close();
    }, []);

    // A choice that was pressed is gone with its list, so the button of the list takes the focus.
    useLayoutEffect(() => {
        if (openDd) opener.current = dialog.current!.querySelector('form [aria-expanded="true"]');
        else if (document.activeElement!.matches('body, dialog')) opener.current!.focus();
    }, [openDd]);

    /**
     * Closes on Escape, and keeps Tab inside the form.
     * @param ev - The key pressed.
     */
    const onKeyDown = (ev: KeyboardEvent) => {
        if (ev.key !== 'Escape' || asking) return;
        ev.preventDefault();
        if (openDd) setOpenDd(null);
        else askToClose();
    };

    /**
     * Submits the active modal form to the API and updates workspace metadata when needed.
     * @param ev - Form submit event.
     */
    const submit = async (ev: FormEvent<HTMLFormElement>) => {
        ev.preventDefault();
        if (isSaving.current) return;
        isSaving.current = true;
        setBusy(true);
        setError('');
        try {
            await form.save();
        } catch (err) {
            if (isEdit && !isGone && err instanceof ApiError && err.status === 404) {
                setIsGone(true);
                setError('This entry was deleted in another window. You can save it as a new one.');
            } else {
                setError((err as Error).message);
            }
        } finally {
            isSaving.current = false;
            setBusy(false);
        }
    };

    const titles: Record<ModalRequest['type'], [string, string, string]> = {
        tx: ['New Transaction', 'Edit Transaction', 'Add Transaction'],
        bill: ['New Recurring Payment', 'Edit Recurring Payment', 'Add Recurring'],
        task: ['New Task', 'Edit Task', 'Add Task'],
        ev: ['New Event', 'Edit Event', 'Add Event'],
        note: ['Stick New Note', 'Edit Sticker Note', 'Stick to Board'],
        profile: ['New Journal Profile', 'New Journal Profile', 'Create Profile'],
    };
    const [newHeading, editHeading, addBtnLabel] = titles[request.type];
    const modalHeading = isEdit ? editHeading : newHeading;
    const submitLabel = isGone ? 'Save as New' : isEdit ? 'Save Changes' : addBtnLabel;

    return (
        <dialog
            ref={dialog}
            data-test="modal-backdrop"
            aria-label={modalHeading}
            className="fixed inset-0 m-0 flex h-dvh max-h-none w-screen max-w-none items-start justify-center overflow-y-auto bg-slate-950/55 p-3 py-6 text-[var(--ink)] backdrop-blur-xs sm:items-center sm:p-4"
            onKeyDown={onKeyDown}
            onCancel={(ev) => {
                ev.preventDefault();
                askToClose();
            }}
            onClick={(ev) => {
                if (ev.target === ev.currentTarget) askToClose();
            }}
        >
            <div className="my-auto w-full max-w-md">
                <div
                    className={`modal-panel overflow-visible rounded-2xl p-4 sm:p-5 ${isEdit ? 'is-editing' : ''}`}
                    onClick={() => {
                        if (openDd) setOpenDd(null);
                    }}
                >
                    <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--paper-border)] pb-2.5">
                        <div className="flex min-w-0 items-center gap-2">
                            <h2 className="truncate font-serif text-base font-bold sm:text-lg">{modalHeading}</h2>
                            {isEdit ? (
                                <span className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold text-white fill-edit">
                                    Editing Entry
                                </span>
                            ) : (
                                <span className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold fill-accent-soft">
                                    New Entry
                                </span>
                            )}
                        </div>
                        <button
                            type="button"
                            data-test="modal-close"
                            aria-label="Close dialog"
                            className="shrink-0 cursor-pointer rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2 py-0.5 text-xs font-bold"
                            onClick={askToClose}
                        >
                            ✕
                        </button>
                    </div>

                    {error && (
                        <p
                            role="alert"
                            data-test="modal-error"
                            className="mb-2.5 rounded-lg bg-[var(--error-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--error-ink)]"
                        >
                            {error}
                        </p>
                    )}

                    <form data-test="modal-form" onSubmit={(ev) => void submit(ev)}>
                        {form.body}

                        <div className="mt-4 flex items-center justify-end gap-2 border-t border-[var(--paper-border)] pt-3">
                            <button
                                type="button"
                                data-test="modal-cancel"
                                className="cursor-pointer rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-3.5 py-1.5 text-xs font-semibold"
                                onClick={askToClose}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                data-test="modal-submit"
                                aria-disabled={busy}
                                className="cursor-pointer aria-disabled:cursor-wait aria-disabled:opacity-70 rounded-xl px-4 py-1.5 text-xs font-semibold text-white shadow-xs"
                                style={{ background: isEdit ? 'var(--edit-border)' : 'var(--accent-btn)' }}
                            >
                                {submitLabel}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
            {asking && (
                <ConfirmDialog
                    question={{ text: 'Discard what you typed?', yes: 'Discard', no: 'Keep editing', onYes: onClose }}
                    onClose={() => setAsking(false)}
                />
            )}
        </dialog>
    );
}
