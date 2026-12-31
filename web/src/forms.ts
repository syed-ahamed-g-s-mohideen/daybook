import type { FormEvent } from 'react';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { holdRowFocus } from './focus';

/**
 * Sends a change and reloads.
 */
export type SaveChange = (key: string, change: () => Promise<unknown>) => Promise<boolean>;

export const INPUT =
    'min-w-0 flex-1 rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1 text-xs text-[var(--ink)] sm:text-sm';
export const BUTTON =
    'shrink-0 cursor-pointer rounded-lg bg-[var(--accent-btn)] px-3 py-1 text-xs font-semibold text-white shadow-xs';
export const QUIET_BUTTON =
    'shrink-0 cursor-pointer rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1 text-xs font-semibold';

/**
 * Locks a form while it saves.
 * @param key - What is changed.
 * @param onSave - Sends the change.
 * @returns Lock state and save.
 */
export function useLock(key: string, onSave: SaveChange) {
    const [isLocked, setIsLocked] = useState(false);

    /**
     * Saves once and keeps any refusal.
     * @param change - Sends the change.
     * @returns Once the change is answered.
     */
    const save = async (change: () => Promise<unknown>) => {
        const focused = document.activeElement as HTMLElement;
        const keepRow = holdRowFocus();
        setIsLocked(true);
        const isSaved = await onSave(key, change);
        // Disabling drops focus, so it is restored.
        flushSync(() => setIsLocked(false));
        if (document.activeElement === document.body) focused.focus();
        keepRow(); // The element may be gone.
        return isSaved;
    };

    return { isLocked, save };
}

/**
 * Picks only the changed fields.
 * @param before - The item as the form opened with it.
 * @param after - Current values.
 * @returns The changed fields.
 */
export function changedFields(before: object, after: Record<string, unknown>) {
    const old = before as Record<string, unknown>;
    return Object.fromEntries(Object.entries(after).filter(([key, value]) => (old[key] ?? null) !== (value ?? null)));
}

/**
 * Submits a one-field form, then empties it.
 * @param event - The submit.
 * @param onText - Saves the text.
 */
export async function submitText(event: FormEvent<HTMLFormElement>, onText: (text: string) => Promise<boolean>) {
    event.preventDefault();
    const form = event.currentTarget;
    const [text] = new FormData(form).values();

    if (await onText(text as string)) form.reset();
}
