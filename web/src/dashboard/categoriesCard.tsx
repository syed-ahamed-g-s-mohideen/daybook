import { type Chapter, onFirst, ruled } from '../book/chapter';
import type { ListPage } from '../utils/bookSpreads';
import type { Figures } from './figures';
import { displayLabel, iconForCategory } from '../utils/labels';

/**
 * The categories that took the most.
 * @param chapter - The book and what the pages need of it.
 * @param figures - What the Dashboard adds up.
 * @param page - Their part on a later page.
 * @returns What it shows.
 */
export function categoriesCard(chapter: Chapter, figures: Figures, page?: ListPage) {
    const { meta, waitFor, fmt } = chapter;
    const { rangeLabel, cats } = figures;
    const shown = page ? cats.slice(page.from, page.to) : onFirst(chapter, 'categories', cats, cats.slice(0, 5));
    return (
        <section
            data-test="dash-categories"
            className={`journal-card flex min-w-0 flex-col rounded-lg p-3 ${ruled(chapter, 'categories')}`}
        >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <h3 className="font-serif text-[13px] font-bold">Spending by Category</h3>
                <span className="truncate rounded-full px-2 py-0.5 font-mono text-[12px] font-semibold fill-accent-soft">
                    {rangeLabel}
                </span>
            </div>
            {waitFor('transactions') ? (
                waitFor('transactions')
            ) : cats.length > 0 ? (
                <div className="page-rows space-y-2">
                    {shown.map(({ cat, amt, pct }) => (
                        <div key={cat} className="min-w-0">
                            <div className="mb-0.5 flex items-center justify-between gap-2 text-xs">
                                <span className="min-w-0 truncate font-semibold">
                                    {iconForCategory(cat, meta)} {displayLabel(cat)}
                                </span>
                                <span className="flex shrink-0 items-center gap-1.5 font-mono text-[12px] font-bold whitespace-nowrap">
                                    <span className="text-[12px] font-normal text-[var(--ink-muted)]">{pct}%</span>
                                    {fmt(amt)}
                                </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--paper-left)]">
                                <div
                                    className="h-full rounded-full"
                                    style={{ width: `${pct}%`, background: 'var(--accent)' }}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <p className="py-1 text-xs text-[var(--ink-muted)]">No expenses in {rangeLabel}.</p>
            )}
        </section>
    );
}
