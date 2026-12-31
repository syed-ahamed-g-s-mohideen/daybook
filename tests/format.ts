/**
 * Turns values into the texts that the app shows, for the page objects of all three tools.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Escapes a text so that a regular expression reads it as written.
 * @param text - Any text, such as the name of an account.
 * @returns The text with every special character escaped.
 */
export function escapeRegExp(text: string) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Names a fixed choice as a drop-down shows it.
 * @param value - Value of the choice, such as "monthly".
 * @returns The value with a capital first letter.
 */
export function optionLabel(value: string) {
    return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Writes a date as a date field shows it.
 * @param iso - Date as YYYY-MM-DD, or an empty string for no date.
 * @returns Such as "05 Jan 2026", or "Optional date".
 */
export function shownDate(iso: string) {
    if (!iso) return 'Optional date';

    const [year, month, day] = iso.split('-');
    return `${day} ${MONTHS[Number(month) - 1]} ${year}`;
}

/**
 * Splits a time into what the time picker offers.
 * @param time - Time as HH:MM on a 24-hour clock, on a step of five minutes.
 * @returns Half of the day, hour from 1 to 12, and minute.
 * @throws {Error} When the picker cannot show that time.
 */
export function timeParts(time: string) {
    const match = /^([01]\d|2[0-3]):([0-5][05])$/.exec(time);

    if (!match) throw new Error(`time must be HH:MM on a step of five minutes, not "${time}"`);

    const hour = Number(match[1]);
    return {
        period: hour >= 12 ? ('PM' as const) : ('AM' as const),
        hour: hour % 12 || 12,
        minute: Number(match[2]),
    };
}

/**
 * Writes a time as a time field shows it.
 * @param time - Time as HH:MM on a 24-hour clock, or an empty string for the whole day.
 * @returns Such as "06:15 PM", or "All Day".
 */
export function shownTime(time: string) {
    if (!time) return 'All Day';

    const { period, hour, minute } = timeParts(time);
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`;
}

/**
 * Counts the months from one month to another, as the arrows of a calendar step through them.
 * @param from - Month as YYYY-MM, or a date in it.
 * @param to - Month as YYYY-MM, or a date in it.
 * @returns How many months forward; negative for backward.
 */
export function monthsBetween(from: string, to: string) {
    /**
     * Numbers a month, counting from the year 0.
     * @param month - Month as YYYY-MM, or a date in it.
     * @returns The number of the month.
     */
    const index = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));

    return index(to) - index(from);
}
