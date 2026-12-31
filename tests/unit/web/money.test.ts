import { assert, integer, property } from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseAmount } from '../../../shared/money';
import type { Transaction } from '../../../shared/schemas';
import { centsToInput, totalOf, totalsByCategory } from '../../../web/src/utils/money';

/**
 * Makes an expense in which only the category and the amount matter.
 * @param category - Its category.
 * @param amount - Its amount in hundredths.
 * @returns The expense.
 */
function expense(category: string, amount: number): Transaction {
    return {
        id: `${category}-${amount}`,
        kind: 'expense',
        date: '2026-06-15',
        accountId: 'bank',
        category,
        amount,
        note: '',
    };
}

describe('centsToInput', () => {
    it('writes two decimals without grouping', () => {
        expect([0, 5, 1250, 123456789, -250].map(centsToInput)).toEqual([
            '0.00',
            '0.05',
            '12.50',
            '1234567.89',
            '-2.50',
        ]);
    });

    it('writes what reading a typed amount gives back', () => {
        assert(
            property(integer({ min: -99_999_999_999, max: 99_999_999_999 }), (cents) => {
                expect(parseAmount(centsToInput(cents))).toBe(cents);
            }),
        );
    });
});

describe('totalOf', () => {
    it('adds amounts, and is 0 for none', () => {
        expect(totalOf([])).toBe(0);
        expect(totalOf([100, -40, 7])).toBe(67);
    });
});

describe('totalsByCategory', () => {
    it('adds up each category and puts the largest first', () => {
        const entries = [expense('food', 300), expense('rent', 1000), expense('food', 900)];

        expect(totalsByCategory(entries)).toEqual([
            ['food', 1200],
            ['rent', 1000],
        ]);
    });

    it('keeps the order of the entries between categories with the same total', () => {
        const entries = [expense('transport', 500), expense('health', 500)];

        expect(totalsByCategory(entries).map(([category]) => category)).toEqual(['transport', 'health']);
    });

    it('has nothing for no entries', () => {
        expect(totalsByCategory([])).toEqual([]);
    });
});
