import type { Chapter } from '../book/chapter';
import type { Figures } from './figures';
import { displayLabel } from '../utils/labels';

/**
 * The three largest expenses of the range.
 * @param chapter - The book and what the pages need of it.
 * @param figures - What the Dashboard adds up.
 * @returns What it shows.
 */
export function topExpensesCard(chapter: Chapter, figures: Figures) {
    const { waitFor, fmt } = chapter;
    const { topExpenses } = figures;
    return (
        <section className="journal-card flex min-w-0 flex-col rounded-lg p-3">
            <h3 className="mb-1.5 font-serif text-[13px] font-bold">Top Expenses in Range</h3>
            {waitFor('transactions') ? (
                waitFor('transactions')
            ) : topExpenses.length > 0 ? (
                <div className="space-y-1.5">
                    {topExpenses.map((t) => (
                        <div
                            key={t.id}
                            className="flex items-center justify-between gap-2 rounded-md border border-[var(--paper-border)] px-2.5 py-1 text-xs"
                        >
                            <div className="min-w-0 flex-1 truncate">
                                <span className="font-semibold">{t.note || displayLabel(t.category)}</span>
                                <span className="ml-1 font-mono text-[10px] text-[var(--ink-muted)]">{t.date}</span>
                            </div>
                            <span className="shrink-0 font-mono text-xs font-bold whitespace-nowrap text-[var(--negative)]">
                                -{fmt(t.amount)}
                            </span>
                        </div>
                    ))}
                </div>
            ) : (
                <p className="text-[11px] text-[var(--ink-muted)]">No expenses in this period.</p>
            )}
        </section>
    );
}
