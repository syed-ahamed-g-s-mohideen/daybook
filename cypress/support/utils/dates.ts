/**
 * The date every test runs on, so month ends and "the next 7 days" never move.
 */
export const TODAY = '2026-01-15';

export const NOW = new Date(2026, 0, 15, 12).getTime(); // TODAY at midday, local time

export const NEXT_DAY = new Date(2026, 0, 16, 12).getTime(); // for a page left open overnight
