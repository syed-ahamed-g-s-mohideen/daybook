import { describe, expect, it } from 'vitest';
import { occurrences, type Schedule } from '../../shared/recurrence';

describe('occurrences', () => {
    it('returns to the 31st after a shorter month', () => {
        expect(occurrences({ start: '2026-01-31', repeat: 'monthly' }, '2026-01-01', '2026-05-31')).toEqual([
            '2026-01-31',
            '2026-02-28',
            '2026-03-31',
            '2026-04-30',
            '2026-05-31',
        ]);
    });

    it('uses 29 February for a monthly 31st in a leap year', () => {
        expect(occurrences({ start: '2028-01-31', repeat: 'monthly' }, '2028-02-01', '2028-02-29')).toEqual([
            '2028-02-29',
        ]);
    });

    it('keeps a 29 February yearly date on the 28th until the next leap year', () => {
        expect(occurrences({ start: '2028-02-29', repeat: 'yearly' }, '2028-01-01', '2032-12-31')).toEqual([
            '2028-02-29',
            '2029-02-28',
            '2030-02-28',
            '2031-02-28',
            '2032-02-29',
        ]);
    });

    it.each([
        ['daily', ['2026-12-30', '2026-12-31', '2027-01-01']],
        ['weekly', ['2026-12-30', '2027-01-06', '2027-01-13']],
    ] as const)('repeats %s across a new year', (repeat, dates) => {
        expect(occurrences({ start: '2026-12-30', repeat }, '2026-12-30', dates[2])).toEqual(dates);
    });

    it.each(['daily', 'weekly', 'monthly', 'yearly'] as const)(
        'gives a window far from the start the same %s dates as counting from the start',
        (repeat) => {
            const schedule: Schedule = { start: '2024-02-29', repeat };
            const all = occurrences(schedule, schedule.start, '2031-12-31');

            for (const from of ['2024-03-01', '2025-02-28', '2026-03-07', '2028-02-29', '2030-12-31']) {
                expect(occurrences(schedule, from, '2031-12-31')).toEqual(all.filter((date) => date >= from));
            }
        },
    );

    it('starts at the start date when the window opens earlier', () => {
        expect(occurrences({ start: '2026-05-10', repeat: 'weekly' }, '2026-01-01', '2026-05-17')).toEqual([
            '2026-05-10',
            '2026-05-17',
        ]);
    });

    it('stops after the end date, which is itself included', () => {
        const schedule: Schedule = { start: '2026-05-01', repeat: 'daily', end: '2026-05-03' };

        expect(occurrences(schedule, '2026-05-01', '2026-05-31')).toEqual(['2026-05-01', '2026-05-02', '2026-05-03']);
        expect(occurrences(schedule, '2026-05-04', '2026-05-31')).toEqual([]);
    });

    it('stops at the end of the window when the end date is later', () => {
        const schedule: Schedule = { start: '2026-05-01', repeat: 'daily', end: '2026-06-01' };

        expect(occurrences(schedule, '2026-05-01', '2026-05-02')).toEqual(['2026-05-01', '2026-05-02']);
    });

    it.each([
        ['2026-05-10', '2026-05-10', ['2026-05-10']],
        ['2026-05-11', '2026-05-31', []],
        ['2026-05-01', '2026-05-09', []],
    ])('shows a one-off only when it is between %s and %s', (from, to, dates) => {
        expect(occurrences({ start: '2026-05-10', repeat: 'none' }, from, to)).toEqual(dates);
    });

    it('gives nothing for a window that ends before it starts', () => {
        expect(occurrences({ start: '2026-01-01', repeat: 'daily' }, '2026-03-02', '2026-03-01')).toEqual([]);
    });

    // Yearly, so a missing stop fails in seconds instead of running for minutes.
    it('stops at the last day of year 9999', () => {
        expect(occurrences({ start: '9998-12-31', repeat: 'yearly' }, '9998-01-01', '9999-12-31')).toEqual([
            '9998-12-31',
            '9999-12-31',
        ]);
    });
});
