import { BookDateField } from '../modal/BookDateField';
import type { Chapter } from '../book/chapter';
import type { DashRange } from '../book/types';
import type { Figures } from './figures';

/**
 * The choice of account and range, with two dates for a range of one’s own.
 * @param chapter - The book and what the pages need of it.
 * @param figures - What the Dashboard adds up.
 * @returns What it shows.
 */
export function dashboardFilters(chapter: Chapter, figures: Figures) {
    const {
        data,
        dashRange,
        dashFrom,
        dashTo,
        onSelectAccount,
        onChangeDashRange,
        onChangeDashFrom,
        onChangeDashTo,
        openDate,
        setOpenDate,
    } = chapter;
    const { validAccFilter } = figures;
    const rangeOpts: { id: DashRange; label: string }[] = [
        { id: 'month', label: 'This Month' },
        { id: '3m', label: '3 Months' },
        { id: 'year', label: 'This Year' },
        { id: 'all', label: 'All Time' },
        { id: 'custom', label: 'Custom' },
    ];
    return (
        <>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap gap-1">
                    <button
                        type="button"
                        data-test="dash-acc-all"
                        aria-pressed={validAccFilter === 'all'}
                        className={`min-h-6 cursor-pointer rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${validAccFilter === 'all' ? 'text-white' : ''}`}
                        style={
                            validAccFilter === 'all'
                                ? { background: 'var(--accent-btn)', borderColor: 'var(--accent-btn)' }
                                : { borderColor: 'var(--paper-border)', background: 'var(--paper-card)' }
                        }
                        onClick={() => onSelectAccount('all')}
                    >
                        All
                    </button>
                    {data.accounts.map((acc) => (
                        <button
                            key={acc.id}
                            type="button"
                            data-test={`dash-acc-${acc.id}`}
                            aria-pressed={validAccFilter === acc.id}
                            className={`min-h-6 max-w-[120px] cursor-pointer truncate rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${validAccFilter === acc.id ? 'text-white' : ''}`}
                            style={
                                validAccFilter === acc.id
                                    ? { background: 'var(--accent-btn)', borderColor: 'var(--accent-btn)' }
                                    : { borderColor: 'var(--paper-border)', background: 'var(--paper-card)' }
                            }
                            onClick={() => onSelectAccount(acc.id)}
                        >
                            {acc.name}
                        </button>
                    ))}
                </div>
                <div className="flex flex-wrap gap-1">
                    {rangeOpts.map((r) => (
                        <button
                            key={r.id}
                            type="button"
                            data-test={`dash-range-${r.id}`}
                            aria-pressed={dashRange === r.id}
                            className={`min-h-6 cursor-pointer rounded-md border px-2 py-0.5 text-[12px] font-semibold ${dashRange === r.id ? 'text-white' : ''}`}
                            style={
                                dashRange === r.id
                                    ? { background: 'var(--accent-btn)', borderColor: 'var(--accent-btn)' }
                                    : {
                                          borderColor: 'var(--paper-border)',
                                          background: 'var(--paper-card)',
                                          color: 'var(--ink-muted)',
                                      }
                            }
                            onClick={() => onChangeDashRange(r.id)}
                        >
                            {r.label}
                        </button>
                    ))}
                </div>
            </div>

            {dashRange === 'custom' && (
                <div className="mb-2 grid grid-cols-2 gap-2 rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] p-2">
                    <BookDateField
                        fieldKey="dashFrom"
                        label="From"
                        value={dashFrom}
                        align="left"
                        openKey={openDate}
                        onToggle={(k) => setOpenDate((cur) => (cur === k ? null : k))}
                        onPick={(iso) => {
                            onChangeDashFrom(iso);
                            setOpenDate(null);
                        }}
                    />
                    <BookDateField
                        fieldKey="dashTo"
                        label="To"
                        value={dashTo}
                        align="right"
                        openKey={openDate}
                        onToggle={(k) => setOpenDate((cur) => (cur === k ? null : k))}
                        onPick={(iso) => {
                            onChangeDashTo(iso);
                            setOpenDate(null);
                        }}
                    />
                </div>
            )}
        </>
    );
}
