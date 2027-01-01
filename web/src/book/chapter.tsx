import type { AccountWithBalance, BookPart, SpreadProps } from './types';
import type { Checklist } from '../../../shared/schemas';
import type { ReactNode } from 'react';
import { isContinued, type ListPage } from '../utils/bookSpreads';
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
    renamingList: Checklist | undefined;
    setRenamingList: Dispatch<SetStateAction<Checklist | undefined>>;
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
 * Helpers that the chapters share.
 * @param props - Data and load state.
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
    // Shown only when every part is known.
    /**
     * An amount in the currency of the book.
     * @param cents - The amount in cents.
     * @param needed - Parts it is made of.
     * @returns The amount, or dots.
     */
    const fmt = (cents: number, ...needed: BookPart[]) =>
        isReady('settings', ...needed) ? formatMoney(cents, currency) : '…';

    /**
     * Stands in for a list that is not loaded.
     * @param needed - Parts the list needs.
     * @returns The placeholder, if any.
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

/**
 * The items of a list on the first spread, or what a pad shows of it.
 * @param chapter - The book.
 * @param key - Name of the list.
 * @param items - All of them.
 * @param onPad - What a pad shows.
 * @returns The items to draw.
 */
export function onFirst<T>(chapter: Pick<SpreadProps, 'sheet'>, key: string, items: T[], onPad: T[] = items): T[] {
    const slice = chapter.sheet?.first[key];
    return slice ? items.slice(slice.from, slice.to) : onPad;
}

/**
 * Marks the card of a list on a computer, with a rule where the list goes on.
 * @param chapter - The book.
 * @param key - Name of the list.
 * @returns The classes, none on a pad.
 */
export function ruled(chapter: Pick<SpreadProps, 'sheet'>, key: string): string {
    if (!chapter.sheet) return '';
    return isContinued(chapter.sheet, key) ? 'page-list is-continued' : 'page-list';
}

/**
 * Marks the card that closes a page of a computer, which needs no rule under it.
 * @param chapter - The book.
 * @returns The class, none on a pad.
 */
export function pageEnd(chapter: Pick<SpreadProps, 'sheet'>): string {
    return chapter.sheet ? 'page-end' : '';
}

/**
 * The two pages after the first spread of a section. A page with nothing left stays blank.
 * @param chapter - The book.
 * @param title - Name of the section, heading the left page.
 * @param pager - Pager beside the title.
 * @param draw - Draws the part of a list.
 * @returns Both pages, or nothing on the first spread and on a pad.
 */
export function laterSpread(
    chapter: Pick<SpreadProps, 'sheet'>,
    title: string,
    pager: ReactNode,
    draw: (page: ListPage) => ReactNode,
): Spread | null {
    const { sheet } = chapter;
    if (!sheet?.left) return null;
    return {
        left: (
            <>
                <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2">
                    <h2 className="truncate font-serif text-base font-bold tracking-tight">{title}, continued</h2>
                    {pager}
                </div>
                {draw(sheet.left)}
            </>
        ),
        right: sheet.right ? draw(sheet.right) : <div data-test="blank-page" className="flex-1" aria-hidden />,
    };
}
