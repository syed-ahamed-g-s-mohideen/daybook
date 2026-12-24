import { describe, expect, it } from 'vitest';
import { addDays, addMonths, daysBetween, daysInMonth, localDate, monthRange, parts, toDate } from '../../shared/dates';

describe('dates', () => {
    it('splits a date with the month counted from 1', () => {
        expect(parts('2026-03-09')).toEqual({ year: 2026, month: 3, day: 9 });
    });

    it('rolls a month or a day past the end into the next one', () => {
        expect(toDate(2026, 13, 1)).toBe('2027-01-01');
        expect(toDate(2026, 4, 31)).toBe('2026-05-01');
    });

    it.each([
        [2026, 1, 31],
        [2026, 2, 28],
        [2028, 2, 29],
        [2000, 2, 29],
        [1900, 2, 28],
        [2026, 4, 30],
        [2026, 12, 31],
    ])('knows the length of %i month %i', (year, month, days) => {
        expect(daysInMonth(year, month)).toBe(days);
    });

    it.each([
        ['2025-12-31', 1, '2026-01-01'],
        ['2026-03-01', -1, '2026-02-28'],
        ['2028-02-28', 1, '2028-02-29'],
        // Clocks change in Europe and America around these dates.
        ['2026-03-28', 2, '2026-03-30'],
        ['2026-10-31', 2, '2026-11-02'],
    ])('adds days to %s', (date, days, result) => {
        expect(addDays(date, days)).toBe(result);
    });

    it.each([
        ['2026-01-31', 1, '2026-02-28'],
        ['2028-01-31', 1, '2028-02-29'],
        ['2026-01-31', 2, '2026-03-31'],
        ['2026-11-30', 3, '2027-02-28'],
        ['2026-03-31', -1, '2026-02-28'],
        ['2028-02-29', 12, '2029-02-28'],
        ['2028-02-29', 48, '2032-02-29'],
    ])('adds months to %s without spilling into the month after', (date, months, result) => {
        expect(addMonths(date, months)).toBe(result);
    });

    it('keeps years before 100 as they were written', () => {
        expect(addDays('0099-12-31', 1)).toBe('0100-01-01');
        expect(addMonths('0050-01-31', 1)).toBe('0050-02-28');
        expect(monthRange('0000-02')).toEqual({ from: '0000-02-01', to: '0000-02-29' });
    });

    it('counts whole days between two dates', () => {
        expect(daysBetween('2028-01-01', '2029-01-01')).toBe(366);
        expect(daysBetween('2026-03-10', '2026-03-09')).toBe(-1);
    });

    it('gives the first and last day of a month', () => {
        expect(monthRange('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    });

    it('reads the date on the local clock, just after and just before midnight', () => {
        expect(localDate(new Date(2026, 0, 1, 0, 5))).toBe('2026-01-01');
        expect(localDate(new Date(2026, 11, 31, 23, 55))).toBe('2026-12-31');
    });
});
