import { describe, expect, it } from 'vitest';
import { escapeRegExp, monthsBetween, optionLabel, shownDate, shownTime, timeParts } from '../format';

describe('shown values', () => {
    it('writes dates, times and choices as the app shows them', () => {
        expect([shownDate('2026-01-05'), shownDate('')]).toEqual(['05 Jan 2026', 'Optional date']);
        expect([shownTime('00:05'), shownTime('12:00'), shownTime('23:55'), shownTime('')]).toEqual([
            '12:05 AM',
            '12:00 PM',
            '11:55 PM',
            'All Day',
        ]);
        expect(optionLabel('monthly')).toBe('Monthly');
        expect(new RegExp(`^${escapeRegExp('Cash (old) $1')}$`).test('Cash (old) $1')).toBe(true);
    });

    it('counts months over the end of a year', () => {
        expect([monthsBetween('2025-11-30', '2026-01'), monthsBetween('2026-01', '2025-11')]).toEqual([2, -2]);
    });

    it('refuses a time the picker cannot show', () => {
        expect(() => timeParts('09:07')).toThrow('step of five minutes');
    });
});
