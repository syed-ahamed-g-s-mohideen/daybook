import { MONTHS_LONG, firstWeekday, formatDisplayDate } from '../utils/dates';
import { daysInMonth, localDate, parts, toDate } from '../../../shared/dates';
import { useState } from 'react';

/**
 * Custom book-themed calendar date-picker popover field.
 * @param props - Field key, label, ISO date value, alignment, optional clear support, open key, and callbacks.
 * @param props.fieldKey - Name of the field, which says whether it is the open one.
 * @param props.label - Label of the field.
 * @param props.value - Date as YYYY-MM-DD, or empty.
 * @param props.align - Edge the calendar lines up with.
 * @param props.allowClear - Whether the date can be left empty.
 * @param props.openKey - The field whose list is open.
 * @param props.onToggle - Opens or closes a list.
 * @param props.onPick - Takes the value chosen.
 * @returns Book-themed calendar popover field.
 */
export function BookDateField({
    fieldKey,
    label,
    value,
    align,
    allowClear = false,
    openKey,
    onToggle,
    onPick,
}: {
    fieldKey: string;
    label: string;
    value: string;
    align: 'left' | 'right';
    allowClear?: boolean;
    openKey: string | null;
    onToggle: (key: string) => void;
    onPick: (iso: string) => void;
}) {
    const today = localDate(new Date());
    const initial = parts(value || today);
    const [viewYear, setViewYear] = useState(initial.year);
    const [viewMonth, setViewMonth] = useState(initial.month - 1);
    const isOpen = openKey === fieldKey;

    const firstDay = firstWeekday(viewYear, viewMonth);
    const dayCount = daysInMonth(viewYear, viewMonth + 1);

    /**
     * Navigates the calendar popover by delta months.
     * @param delta - Month offset (-1 or +1).
     */
    const shiftViewMonth = (delta: number) => {
        const next = viewMonth + delta;
        if (next < 0) {
            setViewMonth(11);
            setViewYear((y) => y - 1);
        } else if (next > 11) {
            setViewMonth(0);
            setViewYear((y) => y + 1);
        } else {
            setViewMonth(next);
        }
    };

    return (
        <div className="block text-[12px] font-semibold tracking-wide uppercase ink-muted">
            <span id={`label-${fieldKey}`}>{label}</span>
            <div className="relative mt-1 normal-case">
                <button
                    type="button"
                    data-test={`date-${fieldKey}`}
                    aria-labelledby={`label-${fieldKey} value-${fieldKey}`}
                    aria-expanded={isOpen}
                    className="book-dd-trigger w-full py-1.5 text-xs font-medium sm:text-sm"
                    onClick={(ev) => {
                        ev.stopPropagation();
                        onToggle(fieldKey);
                    }}
                >
                    <span className="flex items-center gap-1.5 truncate">
                        <span aria-hidden>📅</span>
                        <span id={`value-${fieldKey}`} className="truncate">
                            {formatDisplayDate(value)}
                        </span>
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
                        data-test={`calendar-${fieldKey}`}
                        className={`book-dd-menu book-dd-popover ${align === 'right' ? 'book-dd-menu-right' : 'book-dd-menu-left'} !max-h-none !w-[260px]`}
                        onClick={(ev) => ev.stopPropagation()}
                    >
                        <div className="mb-2.5 flex items-center justify-between">
                            <button
                                type="button"
                                data-test="cal-prev"
                                aria-label="Previous month"
                                className="cursor-pointer rounded-md border border-[var(--paper-border)] bg-[var(--paper-card)] px-2 py-0.5 text-xs font-bold"
                                onClick={() => shiftViewMonth(-1)}
                            >
                                ‹
                            </button>
                            <span className="font-serif text-xs font-bold text-[var(--ink)]">
                                {MONTHS_LONG[viewMonth]} {viewYear}
                            </span>
                            <button
                                type="button"
                                data-test="cal-next"
                                aria-label="Next month"
                                className="cursor-pointer rounded-md border border-[var(--paper-border)] bg-[var(--paper-card)] px-2 py-0.5 text-xs font-bold"
                                onClick={() => shiftViewMonth(1)}
                            >
                                ›
                            </button>
                        </div>
                        <div className="mb-1.5 grid grid-cols-7 text-center text-[12px] font-bold uppercase ink-muted">
                            <span>Su</span>
                            <span>Mo</span>
                            <span>Tu</span>
                            <span>We</span>
                            <span>Th</span>
                            <span>Fr</span>
                            <span>Sa</span>
                        </div>
                        <div className="grid grid-cols-7 place-items-center gap-1">
                            {Array.from({ length: firstDay }, (_, idx) => (
                                <span key={`pad-${idx}`} />
                            ))}
                            {Array.from({ length: dayCount }, (_, idx) => {
                                const day = idx + 1;
                                const iso = toDate(viewYear, viewMonth + 1, day);
                                const isSel = iso === value;
                                return (
                                    <button
                                        key={iso}
                                        type="button"
                                        data-test={`cal-day-${iso}`}
                                        className={`h-7 w-7 cursor-pointer rounded-lg text-xs font-semibold ${isSel ? 'text-white' : 'hover:bg-black/5'}`}
                                        style={isSel ? { background: 'var(--accent-btn)' } : { color: 'var(--ink)' }}
                                        onClick={() => onPick(iso)}
                                    >
                                        {day}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="mt-3 flex justify-between border-t border-[var(--paper-border)] pt-2.5">
                            <button
                                type="button"
                                data-test="cal-today"
                                className="cursor-pointer text-[12px] font-bold text-[var(--accent-ink)]"
                                onClick={() => onPick(today)}
                            >
                                Today
                            </button>
                            {allowClear && (
                                <button
                                    type="button"
                                    data-test="cal-clear"
                                    className="cursor-pointer text-[12px] font-semibold text-[var(--ink-muted)]"
                                    onClick={() => onPick('')}
                                >
                                    Clear
                                </button>
                            )}
                            <button
                                type="button"
                                data-test="cal-done"
                                className="cursor-pointer text-[12px] font-semibold text-[var(--ink-muted)]"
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
