/**
 * Calendar dates are plain "YYYY-MM-DD" text, worked out in UTC so a time zone never moves a day.
 */

const DAY_MS = 86_400_000;

/**
 * @param date - Date as YYYY-MM-DD.
 * @returns Its parts, with the month counted from 1.
 */
export function parts(date: string) {
    const [year, month, day] = date.split('-').map(Number);

    return { year, month, day };
}

// Not Date.UTC, which reads the years 0 to 99 as 1900 to 1999.
function utc(year: number, month: number, day: number) {
    return new Date(new Date(0).setUTCFullYear(year, month - 1, day));
}

// A month or day past the end rolls into the next one.
export function toDate(year: number, month: number, day: number) {
    return utc(year, month, day).toISOString().slice(0, 10);
}

export function daysInMonth(year: number, month: number) {
    return utc(year, month + 1, 0).getUTCDate();
}

/**
 * @param date - Starting date.
 * @param days - Days to add. May be negative.
 * @returns The new date.
 */
export function addDays(date: string, days: number) {
    const { year, month, day } = parts(date);

    return toDate(year, month, day + days);
}

/**
 * Adds months and keeps the day of the month, or the last day when the month is shorter.
 * @param date - Starting date.
 * @param months - Months to add.
 * @returns The new date.
 */
export function addMonths(date: string, months: number) {
    const { year, month, day } = parts(date);
    const target = parts(toDate(year, month + months, 1));

    return toDate(target.year, target.month, Math.min(day, daysInMonth(target.year, target.month)));
}

export function daysBetween(from: string, to: string) {
    return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}

/**
 * @param month - Month as YYYY-MM.
 * @returns Its first and last day.
 */
export function monthRange(month: string) {
    const { year, month: number } = parts(`${month}-01`);

    return { from: `${month}-01`, to: toDate(year, number, daysInMonth(year, number)) };
}

export function localDate(now: Date) {
    return toDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
