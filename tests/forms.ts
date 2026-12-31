/**
 * What the dialogs of the app take, shared by the Cypress, Playwright and Selenium page objects, so that a form is
 * filled with the same names in all three. A field that is left out (undefined) is left as it is.
 */
import { REPEATS } from '../shared/recurrence';
import { EVERY, KINDS, PRIORITIES } from '../shared/schemas';
import { timeParts } from './format';

/**
 * An account made from inside a form.
 */
export type NewAccount = { name: string; icon?: string };

export type TransactionForm = {
    kind?: (typeof KINDS)[number];
    amount?: string;
    account?: string;
    newAccount?: NewAccount;
    toAccount?: string;
    newToAccount?: NewAccount;
    category?: string;
    newCategory?: { name: string; icon?: string };
    date?: string;
    note?: string;
};

export type BillForm = {
    kind?: 'expense' | 'income';
    title?: string;
    amount?: string;
    every?: (typeof EVERY)[number];
    category?: string;
    newCategory?: { name: string };
    account?: string;
    due?: string;
    end?: string;
};

export type BillExpectations = BillForm & { hasAccountPicker?: boolean };

export type TaskForm = { title?: string; priority?: (typeof PRIORITIES)[number]; due?: string };

export type EventForm = {
    title?: string;
    date?: string;
    time?: string;
    repeat?: (typeof REPEATS)[number];
    until?: string;
};

export type NoteForm = { title?: string; body?: string; color?: number };

export type ProfileForm = { name?: string; icon?: string };

/**
 * How a dialog is saved, and what that should lead to.
 */
export type SubmitOptions = {
    times?: 1 | 2;
    shouldClose?: boolean;
    heading?: string;
    error?: string;
};

/**
 * How a new or changed entry is finished: saved as `submit` says, or left open in its dialog when it is false.
 */
export type EntryOptions = { submit?: SubmitOptions | false };

/**
 * How a dialog is left without saving. `discard` answers the question whether to throw away what was typed; a form
 * that was not typed into closes without one, and `discard` is then left out.
 */
export type DismissOptions = {
    by?: 'cross' | 'cancel' | 'device' | 'backdrop';
    discard?: boolean;
};

/**
 * What the app asks before it throws away what was typed.
 */
export const DISCARD_QUESTION = 'Discard what you typed?';

/**
 * The choices of a drop-down that make something new, instead of picking what is there.
 */
export const NEW_ACCOUNT = { value: '__custom_acc__', label: 'Custom Account…' };
export const NEW_CATEGORY = { value: '__custom__', label: 'Custom Category…' };

/**
 * Refuses a value that a drop-down does not offer.
 * @param name - Option of the form.
 * @param value - Value given for it, if any.
 * @param allowed - Values the drop-down offers.
 * @throws {Error} When the value is not one of them.
 */
function verifyOneOf(name: string, value: string | undefined, allowed: readonly string[]) {
    if (value !== undefined && !allowed.includes(value)) {
        throw new Error(`${name} must be one of ${allowed.join(', ')}, not "${value}"`);
    }
}

/**
 * Refuses two options that set the same field in different ways.
 * @param config - The form options.
 * @param first - Option that picks what is there.
 * @param second - Option that makes something new.
 * @throws {Error} When both are given.
 */
function verifyNotBoth(config: object, first: string, second: string) {
    const given = config as Record<string, unknown>;

    if (given[first] !== undefined && given[second] !== undefined) {
        throw new Error(`Give ${first} or ${second}, not both`);
    }
}

/**
 * Refuses transaction options that the form cannot hold.
 * @param config - The transaction options.
 * @throws {Error} When a value is not offered, two options clash, or a destination is given without a transfer.
 */
export function verifyTransactionOptions(config: TransactionForm) {
    verifyOneOf('kind', config.kind, KINDS);
    verifyNotBoth(config, 'account', 'newAccount');
    verifyNotBoth(config, 'toAccount', 'newToAccount');
    verifyNotBoth(config, 'category', 'newCategory');

    const hasDestination = config.toAccount !== undefined || config.newToAccount !== undefined;

    if (hasDestination && config.kind !== undefined && config.kind !== 'transfer') {
        throw new Error(`Only a transfer has a To Account, and kind is "${config.kind}"`);
    }
}

/**
 * Refuses recurring payment options that the form cannot hold.
 * @param config - The recurring payment options.
 * @throws {Error} When a value is not offered or two options clash.
 */
export function verifyBillOptions(config: BillForm) {
    verifyOneOf('kind', config.kind, ['expense', 'income']);
    verifyOneOf('every', config.every, EVERY);
    verifyNotBoth(config, 'category', 'newCategory');

    if (config.due === '') throw new Error('due cannot be emptied: a payment has a first date');
}

/**
 * Refuses a priority that the task form does not offer.
 * @param config - The task options.
 */
export function verifyTaskOptions(config: TaskForm) {
    verifyOneOf('priority', config.priority, PRIORITIES);
}

/**
 * Refuses event options that the form cannot hold.
 * @param config - The event options.
 * @throws {Error} When a repeat is not offered or the time cannot be picked.
 */
export function verifyEventOptions(config: EventForm) {
    verifyOneOf('repeat', config.repeat, REPEATS);
    if (config.time) timeParts(config.time);
    if (config.date === '') throw new Error('date cannot be emptied: an event has a day');
}
