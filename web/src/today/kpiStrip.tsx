import type { Chapter } from '../book/chapter';
import { displayLabel } from '../modal/labels';

/**
 * The amounts spent and received this month.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function kpiStripOf(chapter: Chapter) {
    const { data, currentYm, isReady, fmt } = chapter;
    const monthExp = data.transactions.filter((t) => t.kind === 'expense' && t.date.startsWith(currentYm));
    const catSums = new Map<string, number>();
    for (const tx of monthExp) catSums.set(tx.category, (catSums.get(tx.category) ?? 0) + tx.amount);
    const topCatEntry = [...catSums.entries()].sort((a, b) => b[1] - a[1])[0];
    const topCatText = topCatEntry
        ? `${displayLabel(topCatEntry[0])} highest`
        : isReady('transactions')
          ? 'No expenses yet'
          : '…';
    const incCount = data.transactions.filter((t) => t.kind === 'income' && t.date.startsWith(currentYm)).length;
    return (
        <div className="mb-2.5 grid auto-rows-fr grid-cols-2 gap-2.5">
            <div
                data-test="kpi-spent"
                className="journal-card min-w-0 rounded-xl border-l-4 p-2.5"
                style={{ borderLeftColor: 'var(--negative)' }}
            >
                <p className="truncate text-[10px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                    Spent This Month
                </p>
                <p className="mt-0.5 truncate font-mono text-sm font-bold whitespace-nowrap text-[var(--negative)] sm:text-base">
                    {fmt(data.todayData.spent, 'todayData')}
                </p>
                <p className="truncate text-[11px] text-[var(--ink-muted)]">{topCatText}</p>
            </div>
            <div
                data-test="kpi-received"
                className="journal-card min-w-0 rounded-xl border-l-4 p-2.5"
                style={{ borderLeftColor: 'var(--positive)' }}
            >
                <p className="truncate text-[10px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                    Received
                </p>
                <p className="mt-0.5 truncate font-mono text-sm font-bold whitespace-nowrap text-[var(--positive)] sm:text-base">
                    {fmt(data.todayData.income, 'todayData')}
                </p>
                <p className="truncate text-[11px] text-[var(--ink-muted)]">
                    {isReady('transactions') ? incCount : '…'} income {incCount === 1 ? 'entry' : 'entries'}
                </p>
            </div>
        </div>
    );
}
