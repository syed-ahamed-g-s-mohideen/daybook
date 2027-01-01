import { type Chapter, pageEnd } from '../book/chapter';
import type { Figures } from './figures';

/**
 * What was spent in each of the last three months.
 * @param chapter - The book and what the pages need of it.
 * @param figures - What the Dashboard adds up.
 * @returns What it shows.
 */
export function trendCard(chapter: Chapter, figures: Figures) {
    const { waitFor, fmt, currentYm } = chapter;
    const { trend, maxTrend } = figures;
    return (
        <section className={`journal-card flex min-w-0 flex-col rounded-lg p-2.5 ${pageEnd(chapter)}`}>
            <div className="mb-1.5 flex items-center justify-between">
                <h3 className="font-serif text-[13px] font-bold">Monthly Trend</h3>
                <span className="font-mono text-[12px] text-[var(--ink-muted)]">Last 3 mo</span>
            </div>
            {waitFor('transactions') ? (
                waitFor('transactions')
            ) : trend.length > 0 ? (
                <div className="space-y-1.5">
                    {trend.map((m) => (
                        <div key={m.ym} className="flex min-w-0 items-center gap-2 text-[12px]">
                            <span className="w-11 shrink-0 font-mono text-[12px] font-semibold text-[var(--ink-muted)]">
                                {m.label}
                            </span>
                            <div className="h-2 min-w-6 flex-1 overflow-hidden rounded-full bg-[var(--paper-left)]">
                                <div
                                    className="h-full rounded-full"
                                    style={{
                                        width: `${Math.max(8, Math.round((m.amt / maxTrend) * 100))}%`,
                                        background: m.ym === currentYm ? 'var(--accent)' : 'var(--ink-muted)',
                                        opacity: m.ym === currentYm ? 1 : 0.45,
                                    }}
                                />
                            </div>
                            <span className="shrink-0 text-right font-mono text-[12px] font-semibold whitespace-nowrap tabular-nums">
                                {fmt(m.amt)}
                            </span>
                        </div>
                    ))}
                </div>
            ) : (
                <p className="text-[12px] text-[var(--ink-muted)]">No monthly expenses yet.</p>
            )}
        </section>
    );
}
