import { type Chapter, pageEnd } from '../book/chapter';
import type { LedgerFigures } from './ledgerFigures';

/**
 * Received, spent and what is left of the month.
 * @param chapter - The book and what the pages need of it.
 * @param figures - What the ledger adds up.
 * @returns What it shows.
 */
export function monthTotals(chapter: Chapter, figures: LedgerFigures) {
    const { fmt } = chapter;
    const { monthInc, monthExp, monthNet } = figures;
    return (
        <div
            className={`journal-card flex flex-col divide-y divide-[var(--paper-border)] rounded-xl sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:py-2 sm:text-center ${pageEnd(chapter)}`}
        >
            <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-1.5 sm:block sm:px-2 sm:py-0">
                <p className="text-[12px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">Received</p>
                <p
                    className="truncate font-mono text-xs font-bold whitespace-nowrap tabular-nums text-[var(--positive)] sm:mt-0.5"
                    title={`+${fmt(monthInc, 'transactions')}`}
                >
                    +{fmt(monthInc, 'transactions')}
                </p>
            </div>
            <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-1.5 sm:block sm:px-2 sm:py-0">
                <p className="text-[12px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">Spent</p>
                <p
                    className="truncate font-mono text-xs font-bold whitespace-nowrap tabular-nums text-[var(--negative)] sm:mt-0.5"
                    title={`-${fmt(monthExp, 'transactions')}`}
                >
                    -{fmt(monthExp, 'transactions')}
                </p>
            </div>
            <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-1.5 sm:block sm:px-2 sm:py-0">
                <p className="text-[12px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">Net</p>
                <p
                    className="truncate font-mono text-xs font-bold whitespace-nowrap tabular-nums sm:mt-0.5"
                    title={`${monthNet >= 0 ? '+' : '-'}${fmt(Math.abs(monthNet), 'transactions')}`}
                >
                    {monthNet >= 0 ? '+' : '-'}
                    {fmt(Math.abs(monthNet), 'transactions')}
                </p>
            </div>
        </div>
    );
}
