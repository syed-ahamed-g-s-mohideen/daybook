import { clockParts, clockText, formatDisplayTime, twoDigits } from '../utils/dates';

/**
 * Custom book-themed 12-hour AM/PM Hour + Minute time-picker popover field.
 * @param props - Field key, label, 24-hour HH:MM value, open key, and callbacks.
 * @param props.fieldKey - Name of the field, which says whether it is the open one.
 * @param props.label - Label of the field.
 * @param props.value - Time as HH:MM, 24 hours, or empty.
 * @param props.openKey - The field whose list is open.
 * @param props.onToggle - Opens or closes a list.
 * @param props.onChange - Takes the new time.
 * @returns Book-themed time-picker field.
 */
export function BookTimeField({
    fieldKey,
    label,
    value,
    openKey,
    onToggle,
    onChange,
}: {
    fieldKey: string;
    label: string;
    value: string;
    openKey: string | null;
    onToggle: (key: string) => void;
    onChange: (hhmm: string) => void;
}) {
    const isOpen = openKey === fieldKey;
    const { hour12: curH12, minute: mRaw, period: curPeriod } = clockParts(value || '09:30');
    const minutes = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

    /**
     * Updates hour, minute, or AM/PM period while keeping the other components intact.
     * @param part - Which time component changed.
     * @param nextVal - Chosen value.
     */
    const applyPart = (part: 'hour' | 'minute' | 'period', nextVal: number | string) => {
        const period = part === 'period' ? String(nextVal) : curPeriod;
        const h12 = part === 'hour' ? Number(nextVal) : curH12;
        const min = part === 'minute' ? Number(nextVal) : mRaw;
        onChange(clockText(h12, min, period));
    };

    return (
        <div className="block text-[12px] font-semibold tracking-wide uppercase ink-muted">
            <span id={`label-${fieldKey}`}>{label}</span>
            <div className="relative mt-1 normal-case">
                <button
                    type="button"
                    data-test={`time-${fieldKey}`}
                    aria-labelledby={`label-${fieldKey} value-${fieldKey}`}
                    aria-expanded={isOpen}
                    className="book-dd-trigger w-full py-1.5 text-xs font-medium sm:text-sm"
                    onClick={(ev) => {
                        ev.stopPropagation();
                        onToggle(fieldKey);
                    }}
                >
                    <span className="flex items-center gap-1.5 truncate">
                        <span aria-hidden>🕒</span>
                        <span id={`value-${fieldKey}`}>{formatDisplayTime(value)}</span>
                    </span>
                    <svg
                        className="dd-chev h-3.5 w-3.5 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <path d="m6 9 6 6 6-6" />
                    </svg>
                </button>
                {isOpen && (
                    <div
                        data-test={`time-popover-${fieldKey}`}
                        className="book-dd-menu book-dd-popover book-dd-menu-right !max-h-none !w-[264px]"
                        onClick={(ev) => ev.stopPropagation()}
                    >
                        <div className="mb-3 flex items-center justify-between gap-2">
                            <span className="font-serif text-xs font-bold text-[var(--ink)]">Pick Time</span>
                            <div className="flex gap-1.5">
                                {(['AM', 'PM'] as const).map((per) => (
                                    <button
                                        key={per}
                                        type="button"
                                        data-test={`time-period-${per}`}
                                        className={`cursor-pointer rounded-md border px-2.5 py-0.5 text-[12px] font-bold ${curPeriod === per ? 'text-white' : ''}`}
                                        style={
                                            curPeriod === per
                                                ? { background: 'var(--accent-btn)', borderColor: 'var(--accent-btn)' }
                                                : {
                                                      borderColor: 'var(--paper-border)',
                                                      background: 'var(--paper-card)',
                                                      color: 'var(--ink)',
                                                  }
                                        }
                                        onClick={() => applyPart('period', per)}
                                    >
                                        {per}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <p className="mb-1.5 text-[12px] font-bold tracking-wider uppercase text-[var(--ink-muted)]">
                            Hour
                        </p>
                        <div className="mb-3 grid grid-cols-6 gap-1.5">
                            {Array.from({ length: 12 }, (_, idx) => idx + 1).map((h) => (
                                <button
                                    key={h}
                                    type="button"
                                    data-test={`time-hour-${h}`}
                                    className={`cursor-pointer rounded-md py-1 text-xs font-semibold ${curH12 === h ? 'text-white' : 'hover:bg-black/5'}`}
                                    style={curH12 === h ? { background: 'var(--accent-btn)' } : { color: 'var(--ink)' }}
                                    onClick={() => applyPart('hour', h)}
                                >
                                    {twoDigits(h)}
                                </button>
                            ))}
                        </div>
                        <p className="mb-1.5 text-[12px] font-bold tracking-wider uppercase text-[var(--ink-muted)]">
                            Minute
                        </p>
                        <div className="grid grid-cols-4 gap-1.5">
                            {minutes.map((mm) => (
                                <button
                                    key={mm}
                                    type="button"
                                    data-test={`time-min-${mm}`}
                                    className={`cursor-pointer rounded-md py-1 text-xs font-semibold ${mRaw === mm ? 'text-white' : 'hover:bg-black/5'}`}
                                    style={mRaw === mm ? { background: 'var(--accent-btn)' } : { color: 'var(--ink)' }}
                                    onClick={() => applyPart('minute', mm)}
                                >
                                    :{twoDigits(mm)}
                                </button>
                            ))}
                        </div>
                        <div className="mt-3 flex items-center justify-between border-t border-[var(--paper-border)] pt-2.5">
                            <button
                                type="button"
                                data-test="time-clear"
                                className="cursor-pointer rounded-md px-1.5 py-0.5 text-xs font-semibold text-[var(--ink-muted)]"
                                onClick={() => {
                                    onChange('');
                                    onToggle(fieldKey);
                                }}
                            >
                                Clear (All Day)
                            </button>
                            <button
                                type="button"
                                data-test="time-done"
                                className="cursor-pointer rounded-md px-2 py-0.5 text-xs font-bold text-[var(--accent-ink)]"
                                onClick={() => onToggle(fieldKey)}
                            >
                                Done
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
