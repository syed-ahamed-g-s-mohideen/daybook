import { MONTHS_LONG } from '../modal/labels';
import { addMonths } from '../../../shared/dates';

/**
 * Formats a YYYY-MM month key (or 'all') into a human-readable month heading.
 * @param ym - Month key or 'all'.
 * @returns Formatted month label.
 */
export function formatMonthLabel(ym: string): string {
    if (ym === 'all') return 'All Months';
    const [y, m] = ym.split('-').map(Number);
    return `${MONTHS_LONG[(m - 1) % 12]} ${y}`;
}

/**
 * Shifts a YYYY-MM month key by delta months.
 * @param ym - Current month key or 'all'.
 * @param today - Fallback ISO date when ym is 'all'.
 * @param delta - Month offset (-1 or +1).
 * @returns Next YYYY-MM month string.
 */
export function shiftMonthKey(ym: string, today: string, delta: number): string {
    const base = ym === 'all' ? today.slice(0, 7) : ym;
    return addMonths(`${base}-01`, delta).slice(0, 7);
}
