import type { SubPageKey } from './types';

/**
 * Compact sub-page pager (`< 1/2 >`) that triggers realistic paper-curl sub-page turns.
 * @param props - Section key, zero-based page, total pages, accessible label, and turn callback.
 * @param props.pageKey - Which list of pages.
 * @param props.safePage - Page shown, from 0.
 * @param props.pages - How many there are.
 * @param props.label - Spoken name of the pager.
 * @param props.onSubPageTurn - Turns a page on or back.
 * @returns Inline pager or null when everything fits on 1 page.
 */
export function InlinePager({
    pageKey,
    safePage,
    pages,
    label,
    onSubPageTurn,
}: {
    pageKey: SubPageKey;
    safePage: number;
    pages: number;
    label: string;
    onSubPageTurn: (key: SubPageKey, delta: number) => void;
}) {
    if (pages <= 1) return null;
    return (
        <div
            data-test={`pager-${pageKey}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-1 py-0.5"
        >
            <button
                type="button"
                data-test={`subpage-prev-${pageKey}`}
                disabled={safePage === 0}
                aria-label={`Previous ${label}`}
                className="cursor-pointer rounded px-1.5 py-0.5 text-[12px] font-bold disabled:opacity-35"
                onClick={() => onSubPageTurn(pageKey, -1)}
            >
                ‹
            </button>
            <span className="font-mono text-[12px] font-semibold text-[var(--ink-muted)]">
                {safePage + 1}/{pages}
            </span>
            <button
                type="button"
                data-test={`subpage-next-${pageKey}`}
                disabled={safePage + 1 >= pages}
                aria-label={`Next ${label}`}
                className="cursor-pointer rounded px-1.5 py-0.5 text-[12px] font-bold disabled:opacity-35"
                onClick={() => onSubPageTurn(pageKey, 1)}
            >
                ›
            </button>
        </div>
    );
}
