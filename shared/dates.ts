/**
 * Calendar dates are plain "YYYY-MM-DD" text, worked out in UTC so a time zone never moves a day.
 */

const DAY_MS = 86_400_000;

/**
 * Splits a date into numbers.
 * @param date - Date as YYYY-MM-DD.
 * @returns Its parts, with the month counted from 1.
 */
export function parts(date: string) {
    const [year, month, day] = date.split('-').map(Number);

    return { year, month, day };
}

// Not Date.UTC, which reads the years 0 to 99 as 1900 to 1999.
/**
 * Makes a moment at midnight UTC.
 * @param year - Full year.
 * @param month - Month from 1.
 * @param day - Day of the month.
 * @returns The moment.
 */
function utc(year: number, month: number, day: number) {
    return new Date(new Date(0).setUTCFullYear(year, month - 1, day));
}

// A month or day past the end rolls into the next one.
/**
 * Writes a date, rolling a month or day past the end into the next one.
 * @param year - Full year.
 * @param month - Month from 1.
 * @param day - Day of the month.
 * @returns The date as YYYY-MM-DD.
 */
export function toDate(year: number, month: number, day: number) {
    return utc(year, month, day).toISOString().slice(0, 10);
}

/**
 * Counts the days of a month.
 * @param year - Full year.
 * @param month - Month from 1.
 * @returns Number of days.
 */
export function daysInMonth(year: number, month: number) {
    return utc(year, month + 1, 0).getUTCDate();
}

/**
 * Moves a date by whole days.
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

/**
 * Counts the days from one date to another.
 * @param from - Starting date.
 * @param to - End date.
 * @returns Number of days; negative when the end is earlier.
 */
export function daysBetween(from: string, to: string) {
    return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}

/**
 * Gives the ends of a month.
 * @param month - Month as YYYY-MM.
 * @returns Its first and last day.
 */
export function monthRange(month: string) {
    const { year, month: number } = parts(`${month}-01`);

    return { from: `${month}-01`, to: toDate(year, number, daysInMonth(year, number)) };
}

/**
 * Writes the day that a moment falls on where the program runs.
 * @param now - The moment.
 * @returns The date as YYYY-MM-DD.
 */
export function localDate(now: Date) {
    return toDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
