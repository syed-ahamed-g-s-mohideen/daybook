import type { FormEvent } from 'react';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { holdRowFocus } from './focus';

/**
 * Sends one change and loads the book again. The key names what is changed. It returns whether that worked.
 */
export type SaveChange = (key: string, change: () => Promise<unknown>) => Promise<boolean>;

export const INPUT =
    'min-w-0 flex-1 rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1 text-xs text-[var(--ink)] sm:text-sm';
export const BUTTON =
    'shrink-0 cursor-pointer rounded-lg bg-[var(--accent-btn)] px-3 py-1 text-xs font-semibold text-white shadow-xs';
export const QUIET_BUTTON =
    'shrink-0 cursor-pointer rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1 text-xs font-semibold';

/**
 * Locks a form or a card while its change is saving, so that the next change is made to what is on the page.
 * @param key - What is changed.
 * @param onSave - Sends the change.
 * @returns Whether it is locked, and the way to save.
 */
export function useLock(key: string, onSave: SaveChange) {
    const [isLocked, setIsLocked] = useState(false);

    /**
     * Saves once, however often the button is pressed, and keeps the reason of a refusal.
     * @param change - Sends the change.
     * @returns Once the change is answered.
     */
    const save = async (change: () => Promise<unknown>) => {
        const focused = document.activeElement as HTMLElement;
        const keepRow = holdRowFocus();
        setIsLocked(true);
        const isSaved = await onSave(key, change);
        // Disabling the controls drops the focus. It goes back unless the person has moved elsewhere.
        flushSync(() => setIsLocked(false));
        if (document.activeElement === document.body) focused.focus();
        keepRow(); // what had the focus may be gone
        return isSaved;
    };

    return { isLocked, save };
}

/**
 * Picks the fields that the person has changed, so that saving them keeps what another window did to the others.
 * @param before - The item as the form opened with it.
 * @param after - What the form holds now. A null clears a field.
 * @returns The changed fields.
 */
export function changedFields(before: object, after: Record<string, unknown>) {
    const old = before as Record<string, unknown>;
    return Object.fromEntries(Object.entries(after).filter(([key, value]) => (old[key] ?? null) !== (value ?? null)));
}

/**
 * Reads the one text field of a form, sends it, and empties the form once it is saved.
 * @param event - The submit.
 * @param onText - Saves the text.
 */
export async function submitText(event: FormEvent<HTMLFormElement>, onText: (text: string) => Promise<boolean>) {
    event.preventDefault();
    const form = event.currentTarget;
    const [text] = new FormData(form).values();

    if (await onText(text as string)) form.reset();
}
