import { useLayoutEffect, useRef } from 'react';

/**
 * Something to ask before it is done.
 */
export type Question = {
    text: string;
    yes: string;
    no: string;
    onYes: () => void;
};

/**
 * Asks before something is lost. The browser keeps the focus inside, closes the dialog on Escape, and gives the focus
 * back afterwards. It opens on the answer that changes nothing.
 * @param props - What to ask, and what to do once it is answered.
 * @param props.question - What is asked, the two answers and what yes does.
 * @param props.onClose - Closes the form.
 * @returns The dialog.
 */
export function ConfirmDialog({ question, onClose }: { question: Question; onClose: () => void }) {
    const dialog = useRef<HTMLDialogElement>(null);

    useLayoutEffect(() => {
        const element = dialog.current!;
        element.showModal();
        return () => element.close();
    }, []);

    return (
        <dialog
            ref={dialog}
            data-test="confirm-dialog"
            aria-labelledby="confirm-text"
            className="modal-panel m-auto w-[calc(100%-1.5rem)] max-w-sm rounded-2xl p-4 backdrop:bg-slate-950/55 sm:p-5"
            onCancel={onClose}
        >
            <p id="confirm-text" className="font-serif text-base font-bold">
                {question.text}
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
                <button
                    type="button"
                    data-test="confirm-no"
                    className="cursor-pointer rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-3.5 py-1.5 text-xs font-semibold"
                    onClick={onClose}
                >
                    {question.no}
                </button>
                <button
                    type="button"
                    data-test="confirm-yes"
                    className="cursor-pointer rounded-xl border border-[var(--danger-ink)] bg-[var(--paper-card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--danger-ink)]"
                    onClick={() => {
                        onClose();
                        question.onYes();
                    }}
                >
                    {question.yes}
                </button>
            </div>
        </dialog>
    );
}
