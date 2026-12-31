import type { SubPageKey } from './types';

/**
 * Pager that turns a sub-page.
 * @param props - Position and turn action.
 * @param props.pageKey - Which list of pages.
 * @param props.safePage - Page shown, from 0.
 * @param props.pages - How many there are.
 * @param props.label - Spoken name of the pager.
 * @param props.onSubPageTurn - Turns a page on or back.
 * @returns The pager, if needed.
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
            className="mr-2 inline-flex shrink-0 items-center gap-1 ink-box px-1 py-0.5"
        >
            <button
                type="button"
                data-test={`subpage-prev-${pageKey}`}
                disabled={safePage === 0}
                aria-label={`Previous ${label}`}
                className="min-h-6 min-w-6 cursor-pointer rounded text-[12px] font-bold disabled:opacity-35"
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
                className="min-h-6 min-w-6 cursor-pointer rounded text-[12px] font-bold disabled:opacity-35"
                onClick={() => onSubPageTurn(pageKey, 1)}
            >
                ›
            </button>
        </div>
    );
}
