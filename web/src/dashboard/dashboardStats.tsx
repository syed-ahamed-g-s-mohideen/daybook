import type { Chapter } from '../book/chapter';
import type { Figures } from './figures';

/**
 * Net worth, cash flow, received and spent.
 * @param chapter - The book and what the pages need of it.
 * @param figures - What the Dashboard adds up.
 * @returns What it shows.
 */
export function dashboardStats(chapter: Chapter, figures: Figures) {
    const { fmt } = chapter;
    const { isTablet, netWorth, cashFlow, totalInc, totalExp } = figures;
    return (
        <div className={`mb-2 grid auto-rows-fr gap-2 ${isTablet ? 'grid-cols-2 md:grid-cols-4' : 'grid-cols-2'}`}>
            <div
                data-test="dash-net-worth"
                className="journal-card flex min-w-0 flex-col justify-center rounded-lg px-2.5 py-2"
            >
                <p className="truncate text-[9.5px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                    Net Worth
                </p>
                <p
                    className="mt-0.5 truncate font-mono text-xs leading-tight font-bold whitespace-nowrap tabular-nums sm:text-[13px]"
                    title={fmt(netWorth, 'accounts')}
                >
                    {fmt(netWorth, 'accounts')}
                </p>
            </div>
            <div
                data-test="dash-cash-flow"
                className="journal-card flex min-w-0 flex-col justify-center rounded-lg px-2.5 py-2"
            >
                <p className="truncate text-[9.5px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                    Cash Flow
                </p>
                <p
                    className="mt-0.5 truncate font-mono text-xs leading-tight font-bold whitespace-nowrap tabular-nums sm:text-[13px]"
                    style={{ color: cashFlow >= 0 ? 'var(--positive)' : 'var(--negative)' }}
                    title={`${cashFlow >= 0 ? '+' : '-'}${fmt(Math.abs(cashFlow), 'transactions')}`}
                >
                    {cashFlow >= 0 ? '+' : '-'}
                    {fmt(Math.abs(cashFlow), 'transactions')}
                </p>
            </div>
            <div className="journal-card flex min-w-0 flex-col justify-center rounded-lg px-2.5 py-2">
                <p className="truncate text-[9.5px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                    Received
                </p>
                <p
                    className="mt-0.5 truncate font-mono text-xs leading-tight font-bold whitespace-nowrap tabular-nums text-[var(--positive)] sm:text-[13px]"
                    title={fmt(totalInc, 'transactions')}
                >
                    {fmt(totalInc, 'transactions')}
                </p>
            </div>
            <div className="journal-card flex min-w-0 flex-col justify-center rounded-lg px-2.5 py-2">
                <p className="truncate text-[9.5px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                    Spent
                </p>
                <p
                    className="mt-0.5 truncate font-mono text-xs leading-tight font-bold whitespace-nowrap tabular-nums text-[var(--negative)] sm:text-[13px]"
                    title={fmt(totalExp, 'transactions')}
                >
                    {fmt(totalExp, 'transactions')}
                </p>
            </div>
        </div>
    );
}
