import { addMonths, parts } from '../../../shared/dates';

/**
 * Month names as they are shortened, January first.
 */
export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Month names in full, January first.
 */
export const MONTHS_LONG = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
];

/**
 * Writes a number with at least two digits, as clocks and dates do.
 * @param value - A whole number from 0.
 * @returns The number, with a zero in front when it has one digit.
 */
export function twoDigits(value: number): string {
    return String(value).padStart(2, '0');
}

/**
 * Formats a date for reading, as "05 Mar 2026".
 * @param iso - Date as YYYY-MM-DD, if one was picked.
 * @returns The date, or "Optional date" when there is none.
 */
export function formatDisplayDate(iso?: string): string {
    if (!iso) return 'Optional date';
    const { year, month, day } = parts(iso);
    return `${twoDigits(day)} ${MONTHS_SHORT[(month - 1) % 12]} ${year}`;
}

/**
 * Reads a time of day as a 12-hour clock shows it.
 * @param hhmm - Time as HH:MM on the 24-hour clock.
 * @returns The hour from 1 to 12, the minute and the half of the day.
 */
export function clockParts(hhmm: string): { hour12: number; minute: number; period: 'AM' | 'PM' } {
    const [hour, minute] = hhmm.split(':').map(Number);
    return { hour12: hour % 12 === 0 ? 12 : hour % 12, minute, period: hour >= 12 ? 'PM' : 'AM' };
}

/**
 * Writes a time picked on a 12-hour clock as it is stored.
 * @param hour12 - Hour from 1 to 12.
 * @param minute - Minute from 0 to 59.
 * @param period - "AM" or "PM".
 * @returns Time as HH:MM on the 24-hour clock.
 */
export function clockText(hour12: number, minute: number, period: string): string {
    const hour = period === 'PM' ? (hour12 === 12 ? 12 : hour12 + 12) : hour12 === 12 ? 0 : hour12;
    return `${twoDigits(hour)}:${twoDigits(minute)}`;
}

/**
 * Formats a time of day for reading, as "09:30 AM".
 * @param hhmm - Time as HH:MM on the 24-hour clock, if one was picked.
 * @returns The time, or "All Day" when there is none.
 */
export function formatDisplayTime(hhmm?: string): string {
    if (!hhmm) return 'All Day';
    const { hour12, minute, period } = clockParts(hhmm);
    return `${twoDigits(hour12)}:${twoDigits(minute)} ${period}`;
}

/**
 * Finds the weekday on which a month starts.
 * @param year - Full year.
 * @param month - Month counted from 0.
 * @returns The weekday, where 0 is Sunday.
 */
export function firstWeekday(year: number, month: number): number {
    return new Date(year, month, 1).getDay();
}

/**
 * Names a month for a heading, as "March 2026".
 * @param ym - Month as YYYY-MM, or "all".
 * @returns The heading, which is "All Months" for "all".
 */
export function formatMonthLabel(ym: string): string {
    if (ym === 'all') return 'All Months';
    const [year, month] = ym.split('-').map(Number);
    return `${MONTHS_LONG[(month - 1) % 12]} ${year}`;
}

/**
 * Names a month where there is little room, as "Mar 26".
 * @param ym - Month as YYYY-MM.
 * @returns The short name of the month and the last two digits of the year.
 */
export function formatShortMonth(ym: string): string {
    const [year, month] = ym.split('-').map(Number);
    return `${MONTHS_SHORT[(month - 1) % 12]} ${String(year).slice(2)}`;
}

/**
 * Moves a month key some months forwards or back.
 * @param ym - Month as YYYY-MM, or "all".
 * @param today - Date whose month is the start when the key is "all".
 * @param delta - Months to move, negative for back.
 * @returns The new month as YYYY-MM.
 */
export function shiftMonthKey(ym: string, today: string, delta: number): string {
    const base = ym === 'all' ? today.slice(0, 7) : ym;
    return addMonths(`${base}-01`, delta).slice(0, 7);
}
