import type { Chapter } from '../book/chapter';
import type { Figures } from './figures';

/**
 * What the recurring payments come to in a year.
 * @param chapter - The book and what the pages need of it.
 * @param figures - What the Dashboard adds up.
 * @returns What it shows.
 */
export function yearlySummaryCard(chapter: Chapter, figures: Figures) {
    const { data, waitFor, fmt, profileName, onOpenModal } = chapter;
    const { billsThisYear } = figures;
    return (
        <section className="journal-card min-w-0 rounded-lg p-3">
            <div className="mb-1 flex items-center justify-between gap-2">
                <h3 className="font-serif text-[13px] font-bold">Yearly Recurring Summary</h3>
                <button
                    type="button"
                    data-test="dash-new-bill"
                    className="shrink-0 cursor-pointer rounded-md border border-[var(--paper-border)] bg-[var(--paper-card)] px-2 py-0.5 text-[10.5px] font-semibold"
                    onClick={() => onOpenModal({ type: 'bill' })}
                >
                    + Recurring
                </button>
            </div>
            {waitFor('recurring', 'yearSummary') ? (
                waitFor('recurring', 'yearSummary')
            ) : billsThisYear > 0 ? (
                <p className="text-xs leading-snug break-words text-[var(--ink-muted)]">
                    Recurring payments come to{' '}
                    <strong className="whitespace-nowrap text-[var(--ink)]">
                        {fmt(data.yearSummary.recurringPerYear)}
                    </strong>{' '}
                    in {data.yearSummary.year} (
                    <strong className="whitespace-nowrap text-[var(--ink)]">
                        {fmt(data.yearSummary.recurringPerMonth)}
                    </strong>
                    /mo average across {billsThisYear} {billsThisYear === 1 ? 'bill' : 'bills'}).
                </p>
            ) : (
                <p className="text-xs leading-snug text-[var(--ink-muted)]">
                    No recurring bills configured for {profileName}.
                </p>
            )}
        </section>
    );
}
