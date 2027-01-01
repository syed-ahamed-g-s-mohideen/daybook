import { describe, expect, it } from 'vitest';
import { earlierEntries, withEntry } from '../../../web/src/utils/entries';

const first = { date: '2026-06-01', text: 'First' };
const second = { date: '2026-06-02', text: 'Second' };

describe('withEntry', () => {
    // Test Description: a day has one entry, so writing it again replaces the old one.
    it('replaces the entry of the same day and keeps the others', () => {
        const again = { date: '2026-06-01', text: 'Again' };

        expect(withEntry([first, second], again)).toEqual([second, again]);
    });

    // Test Description: an entry stays for its words or its mood, and goes when it has neither.
    it('keeps a mood without words and removes an empty entry', () => {
        const mood = { date: '2026-06-01', text: '', mood: 'low' as const };

        expect(withEntry([first], mood)).toEqual([mood]);
        expect(withEntry([first, second], { date: '2026-06-01', text: '' })).toEqual([second]);
    });
});

describe('earlierEntries', () => {
    // Test Description: the list holds the days before today, newest first.
    it('leaves out today and later, newest first', () => {
        const entries = [first, { date: '2026-06-10', text: 'Today' }, second, { date: '2026-07-01', text: 'Later' }];

        expect(earlierEntries(entries, '2026-06-10')).toEqual([second, first]);
    });
});
