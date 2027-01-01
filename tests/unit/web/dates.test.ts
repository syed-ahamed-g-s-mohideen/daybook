import { describe, expect, it } from 'vitest';
import {
    clockParts,
    clockText,
    firstWeekday,
    formatDisplayDate,
    formatDisplayTime,
    formatMonthLabel,
    formatShortMonth,
    MONTHS_LONG,
    MONTHS_SHORT,
    shiftMonthKey,
    twoDigits,
    weekdayName,
} from '../../../web/src/utils/dates';

describe('month names', () => {
    it('has the twelve months, each short name starting its full one', () => {
        expect(MONTHS_LONG).toHaveLength(12);
        expect(MONTHS_SHORT).toEqual(MONTHS_LONG.map((name) => name.slice(0, 3)));
    });
});

describe('twoDigits', () => {
    it('puts a zero before one digit only', () => {
        expect([0, 9, 10, 2026].map(twoDigits)).toEqual(['00', '09', '10', '2026']);
    });
});

describe('weekdayName', () => {
    it('names each day of a week', () => {
        const week = [7, 8, 9, 10, 11, 12, 13].map((day) => weekdayName(`2026-06-${twoDigits(day)}`));

        expect(week).toEqual(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
    });
});

describe('formatDisplayDate', () => {
    it('writes the day, the short month and the year', () => {
        expect(formatDisplayDate('2026-03-05')).toBe('05 Mar 2026');
        expect(formatDisplayDate('2026-12-31')).toBe('31 Dec 2026');
    });

    it('says that a date is optional when there is none', () => {
        expect(formatDisplayDate()).toBe('Optional date');
        expect(formatDisplayDate('')).toBe('Optional date');
    });
});

describe('the 12-hour clock', () => {
    it('reads midnight and noon as 12, in their own half of the day', () => {
        expect(clockParts('00:00')).toEqual({ hour12: 12, minute: 0, period: 'AM' });
        expect(clockParts('12:05')).toEqual({ hour12: 12, minute: 5, period: 'PM' });
        expect(clockParts('23:59')).toEqual({ hour12: 11, minute: 59, period: 'PM' });
        expect(clockText(12, 0, 'AM')).toBe('00:00');
        expect(clockText(12, 5, 'PM')).toBe('12:05');
    });

    it('writes back every hour of the day as it read it', () => {
        for (let hour = 0; hour < 24; hour++) {
            const stored = `${twoDigits(hour)}:45`;
            const { hour12, minute, period } = clockParts(stored);
            expect(clockText(hour12, minute, period)).toBe(stored);
        }
    });

    it('formats a time for reading, and says "All Day" when there is none', () => {
        expect(formatDisplayTime('09:30')).toBe('09:30 AM');
        expect(formatDisplayTime('15:05')).toBe('03:05 PM');
        expect(formatDisplayTime()).toBe('All Day');
        expect(formatDisplayTime('')).toBe('All Day');
    });
});

describe('months', () => {
    it('finds the weekday on which a month starts, with the month counted from 0', () => {
        expect(firstWeekday(2026, 0)).toBe(4); // 1 January 2026 is a Thursday
        expect(firstWeekday(2026, 2)).toBe(0); // 1 March 2026 is a Sunday
    });

    it('names a month for a heading and for little room', () => {
        expect(formatMonthLabel('2026-03')).toBe('March 2026');
        expect(formatMonthLabel('all')).toBe('All Months');
        expect(formatShortMonth('2026-12')).toBe('Dec 26');
        expect(formatShortMonth('2007-01')).toBe('Jan 07');
    });

    it('moves a month key across the turn of a year', () => {
        expect(shiftMonthKey('2026-01', '2026-06-15', -1)).toBe('2025-12');
        expect(shiftMonthKey('2026-12', '2026-06-15', 1)).toBe('2027-01');
    });

    it('starts from the month of today when every month is shown', () => {
        expect(shiftMonthKey('all', '2026-06-15', -1)).toBe('2026-05');
        expect(shiftMonthKey('all', '2026-06-15', 1)).toBe('2026-07');
    });
});
