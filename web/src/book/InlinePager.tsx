import type { SubPageKey } from './types';

/**
 * Says in words that a list goes on, or began on an earlier page, and turns there.
 * @param props - Position and turn action.
 * @param props.pageKey - Which list.
 * @param props.safePage - Page shown, from 0.
 * @param props.pages - How many there are.
 * @param props.label - Spoken name of what turns.
 * @param props.onSubPageTurn - Turns a page on or back.
 * @returns The links, if the list takes more than one page.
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
            data-page={`${safePage + 1}/${pages}`}
            className="mr-2 inline-flex shrink-0 items-center gap-2"
        >
            {safePage > 0 && (
                <button
                    type="button"
                    data-test={`subpage-prev-${pageKey}`}
                    aria-label={`‹ Earlier: previous ${label}`}
                    className="overleaf-link"
                    onClick={() => onSubPageTurn(pageKey, -1)}
                >
                    ‹ Earlier
                </button>
            )}
            {safePage + 1 < pages && (
                <button
                    type="button"
                    data-test={`subpage-next-${pageKey}`}
                    aria-label={`More overleaf: next ${label}`}
                    className="overleaf-link"
                    onClick={() => onSubPageTurn(pageKey, 1)}
                >
                    More overleaf ›
                </button>
            )}
        </div>
    );
}
