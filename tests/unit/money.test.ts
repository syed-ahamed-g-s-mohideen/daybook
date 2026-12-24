import { describe, expect, it } from 'vitest';
import { CURRENCIES, formatMoney, parseAmount } from '../../shared/money';

describe('parseAmount', () => {
    it.each(['12,50', '1,2,345', ',500', '500,'])('refuses the comma in %s', (text) => {
        expect(parseAmount(text)).toBeUndefined();
    });

    it('accepts lakh grouping', () => {
        expect(parseAmount('1,23,456.78')).toBe(12345678);
    });

    it.each([
        ['1,250.5', 125050],
        ['  42  ', 4200],
        ['0.07', 7],
        ['12.34', 1234],
        ['-3.5', -350],
        ['1,00,000', 10_000_000],
        ['9999999999.99', 999_999_999_999],
    ])('reads %j as hundredths', (text, minor) => {
        expect(parseAmount(text)).toBe(minor);
    });

    it('does not make a negative zero', () => {
        expect(parseAmount('-0.00')).toBe(0);
    });

    it.each(['', '   ', 'abc', '1.234', '1.', '.5', '--1', '+5', '1e3', '12 50', '$5', '12345678901'])(
        'refuses %j',
        (text) => {
            expect(parseAmount(text)).toBeUndefined();
        },
    );

    it('keeps sums exact where floating point would drift', () => {
        expect(parseAmount('0.1')! + parseAmount('0.2')!).toBe(parseAmount('0.3'));
    });
});

describe('formatMoney', () => {
    it.each([
        ['INR', '₹1,23,456.50'],
        ['USD', '$123,456.50'],
        ['EUR', '€123,456.50'],
        ['GBP', '£123,456.50'],
    ] as const)('shows %s with its symbol and grouping', (currency, text) => {
        expect(formatMoney(12_345_650, currency)).toBe(text);
    });

    it('shows a debt with a minus sign', () => {
        expect(formatMoney(-5, 'USD')).toBe('-$0.05');
    });

    it('has a format for every currency offered', () => {
        for (const currency of CURRENCIES) expect(formatMoney(100, currency)).toContain('1.00');
    });
});
