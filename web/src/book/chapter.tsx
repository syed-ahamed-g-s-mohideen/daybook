import type { AccountWithBalance, BookPart, SpreadProps } from './types';
import type { Checklist } from '../../../shared/schemas';
import type { ReactNode } from 'react';
import type { TodoFilter } from '../today/todo';
import { formatMoney } from '../../../shared/money';
import type { Dispatch, SetStateAction } from 'react';

/**
 * What the chapters keep while the book is open.
 */
export type ChapterState = {
    openDate: string | null;
    setOpenDate: Dispatch<SetStateAction<string | null>>;
    openMoneyDd: 'type' | 'category' | null;
    setOpenMoneyDd: Dispatch<SetStateAction<'type' | 'category' | null>>;
    todoFilter: TodoFilter;
    setTodoFilter: Dispatch<SetStateAction<TodoFilter>>;
    renamingList: Checklist | undefined;
    setRenamingList: Dispatch<SetStateAction<Checklist | undefined>>;
    overviewMonth: string;
    setOverviewMonth: Dispatch<SetStateAction<string>>;
    editingAccount: AccountWithBalance | undefined;
    setEditingAccount: Dispatch<SetStateAction<AccountWithBalance | undefined>>;
    draggedNoteId: string | null;
    setDraggedNoteId: Dispatch<SetStateAction<string | null>>;
};

/**
 * Everything a chapter is drawn from.
 */
export type Chapter = SpreadProps & ChapterState & ReturnType<typeof readBook>;

/**
 * The two pages of a chapter.
 */
export type Spread = { left: ReactNode; right: ReactNode };

/**
 * Reads the book: what has loaded, how to show an amount and what to show in place of a missing list.
 * @param props - The data, how far each part has loaded and how to load again.
 * @param props.data - The book.
 * @param props.parts - How far each part has loaded.
 * @param props.onRetry - Loads again what failed.
 * @returns The helpers that the chapters share.
 */
export function readBook({ data, parts, onRetry }: SpreadProps) {
    const currency = data.settings.currency;
    /**
     * Whether parts of the book are loaded.
     * @param needed - The parts.
     * @returns True when all are.
     */
    const isReady = (...needed: BookPart[]) => needed.every((part) => parts[part] === 'ready');
    // An amount is shown only once everything it is made of is known, and the currency with it.
    /**
     * An amount in the currency of the book.
     * @param cents - The amount in cents.
     * @param needed - Parts it is made of.
     * @returns The text, or dots while a part is missing.
     */
    const fmt = (cents: number, ...needed: BookPart[]) =>
        isReady('settings', ...needed) ? formatMoney(cents, currency) : '…';

    /**
     * Stands in for a list that is not there yet, so that the page never calls it empty before it knows.
     * @param needed - Parts of the book that the list is made of.
     * @returns What to show in its place, or nothing once all of them have loaded.
     */
    const waitFor = (...needed: BookPart[]) => {
        if (isReady(...needed)) return null;
        if (needed.every((part) => parts[part] !== 'failed')) {
            return (
                <p data-test="part-loading" className="py-2 text-center text-xs text-[var(--ink-muted)]">
                    Loading…
                </p>
            );
        }
        return (
            <p data-test="part-failed" className="py-2 text-center text-xs text-[var(--error-ink)]">
                This could not be loaded.{' '}
                <button type="button" className="cursor-pointer font-semibold underline" onClick={onRetry}>
                    Try again
                </button>
            </p>
        );
    };
    const currentYm = data.today.slice(0, 7);
    const accById = new Map(data.accounts.map((a) => [a.id, a]));

    return { currency, isReady, fmt, waitFor, currentYm, accById };
}
