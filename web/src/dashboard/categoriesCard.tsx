import type { Chapter } from '../book/chapter';
import type { Figures } from './figures';
import { displayLabel, iconForCategory } from '../modal/labels';

/**
 * The five categories that took the most.
 * @param chapter - The book and what the pages need of it.
 * @param figures - What the Dashboard adds up.
 * @returns What it shows.
 */
export function categoriesCard(chapter: Chapter, figures: Figures) {
    const { meta, waitFor, fmt } = chapter;
    const { rangeLabel, cats } = figures;
    return (
        <section data-test="dash-categories" className="journal-card flex min-w-0 flex-col rounded-lg p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="font-serif text-[13px] font-bold">Spending by Category</h3>
                <span
                    className="truncate rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold"
                    style={{ background: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
                >
                    {rangeLabel}
                </span>
            </div>
            {waitFor('transactions') ? (
                waitFor('transactions')
            ) : cats.length > 0 ? (
                <div className="space-y-2">
                    {cats.slice(0, 5).map(({ cat, amt, pct }) => (
                        <div key={cat} className="min-w-0">
                            <div className="mb-0.5 flex items-center justify-between gap-2 text-xs">
                                <span className="min-w-0 truncate font-semibold">
                                    {iconForCategory(cat, meta)} {displayLabel(cat)}
                                </span>
                                <span className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] font-bold whitespace-nowrap">
                                    <span className="text-[10px] font-normal text-[var(--ink-muted)]">{pct}%</span>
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
