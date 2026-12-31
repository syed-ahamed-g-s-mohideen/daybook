import { addDays, addMonths, daysBetween, parts } from './dates';

export const REPEATS = ['none', 'daily', 'weekly', 'monthly', 'yearly'] as const;

type Repeat = (typeof REPEATS)[number];

export type Schedule = { start: string; repeat: Repeat; end?: string };

/**
 * Counted from the start date, so a payment on the 31st returns to the 31st after a shorter month.
 * @param schedule - What repeats.
 * @param schedule.start - First date.
 * @param schedule.repeat - How often it comes back.
 * @param index - 0 for the start date.
 * @returns The date.
 */
function occurrence({ start, repeat }: Schedule, index: number) {
    if (repeat === 'daily') return addDays(start, index);
    if (repeat === 'weekly') return addDays(start, index * 7);
    if (repeat === 'monthly') return addMonths(start, index);
    return addMonths(start, index * 12);
}

/**
 * An index at or just before the first occurrence on or after a date, so long ranges cost little.
 * @param schedule - What repeats.
 * @param schedule.start - First date.
 * @param schedule.repeat - How often it comes back.
 * @param from - Date to reach.
 * @returns The index to start counting at.
 */
function firstIndex({ start, repeat }: Schedule, from: string) {
    if (from <= start) return 0;

    const days = daysBetween(start, from);
    const months = (parts(from).year - parts(start).year) * 12 + parts(from).month - parts(start).month;
    const steps = { daily: days, weekly: Math.floor(days / 7), monthly: months, yearly: Math.floor(months / 12) };

    return Math.max(0, steps[repeat as keyof typeof steps] - 1);
}

/**
 * Lists the dates that a schedule falls on in a range.
 * @param schedule - What repeats.
 * @param from - First date wanted.
 * @param to - Last date wanted.
 * @returns Every occurrence date in the range, oldest first.
 */
export function occurrences(schedule: Schedule, from: string, to: string) {
    const last = schedule.end && schedule.end < to ? schedule.end : to;

    if (schedule.repeat === 'none') return schedule.start >= from && schedule.start <= last ? [schedule.start] : [];

    const dates: string[] = [];
    for (let index = firstIndex(schedule, from); ; index += 1) {
        const date = occurrence(schedule, index);
        // Past year 9999 a date starts with "+", which sorts before every other date.
        if (date.startsWith('+') || date > last) return dates;
        if (date >= from) dates.push(date);
    }
}
