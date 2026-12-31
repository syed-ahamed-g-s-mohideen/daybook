import type { Chapter } from '../book/chapter';
import { formatMonthLabel, shiftMonthKey } from '../book/months';

/**
 * Steps through the months of the ledger.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function monthBar(chapter: Chapter) {
    const { data, moneyMonth, currentYm, onChangeMoneyMonth } = chapter;
    return (
        <div className="journal-card mb-2 flex flex-wrap items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5">
            <div className="flex items-center gap-1">
                <button
                    type="button"
                    data-test="money-month-prev"
                    aria-label="Previous month"
                    className="cursor-pointer rounded-md border border-[var(--paper-border)] bg-[var(--paper-left)] px-2 py-0.5 text-xs font-bold"
                    onClick={() => onChangeMoneyMonth(shiftMonthKey(moneyMonth, data.today, -1))}
                >
                    ‹
                </button>
                <span
                    data-test="money-month-label"
                    className="min-w-[96px] text-center font-serif text-[11.5px] font-bold sm:min-w-[112px] sm:text-xs"
                >
                    {formatMonthLabel(moneyMonth)}
                </span>
                <button
                    type="button"
                    data-test="money-month-next"
                    aria-label="Next month"
                    className="cursor-pointer rounded-md border border-[var(--paper-border)] bg-[var(--paper-left)] px-2 py-0.5 text-xs font-bold"
                    onClick={() => onChangeMoneyMonth(shiftMonthKey(moneyMonth, data.today, 1))}
                >
                    ›
                </button>
            </div>
            <div className="flex items-center gap-1">
                <button
                    type="button"
                    data-test="money-month-current"
                    aria-pressed={moneyMonth === currentYm}
                    className={`cursor-pointer rounded-md border px-2 py-0.5 text-[10px] font-semibold ${moneyMonth === currentYm ? 'text-white' : ''}`}
                    style={
                        moneyMonth === currentYm
                            ? { background: 'var(--accent-btn)', borderColor: 'var(--accent-btn)' }
                            : {
                                  borderColor: 'var(--paper-border)',
                                  background: 'var(--paper-card)',
                                  color: 'var(--ink-muted)',
                              }
                    }
                    onClick={() => onChangeMoneyMonth(currentYm)}
                >
                    Current
                </button>
                <button
                    type="button"
                    data-test="money-month-all"
                    aria-pressed={moneyMonth === 'all'}
                    className={`cursor-pointer rounded-md border px-2 py-0.5 text-[10px] font-semibold ${moneyMonth === 'all' ? 'text-white' : ''}`}
                    style={
                        moneyMonth === 'all'
                            ? { background: 'var(--accent-btn)', borderColor: 'var(--accent-btn)' }
                            : {
                                  borderColor: 'var(--paper-border)',
                                  background: 'var(--paper-card)',
                                  color: 'var(--ink-muted)',
                              }
                    }
                    onClick={() => onChangeMoneyMonth('all')}
                >
                    All
                </button>
            </div>
        </div>
    );
}
