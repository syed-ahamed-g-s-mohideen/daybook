import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { balance, monthSummary, yearSummary } from '../../shared/budget';
import { addDays, addMonths, daysBetween, daysInMonth, monthRange, parts } from '../../shared/dates';
import { CURRENCIES, formatMoney, parseAmount } from '../../shared/money';
import { occurrences, REPEATS } from '../../shared/recurrence';
import { emptyData, type Transaction } from '../../shared/schemas';

// Rules that hold for every date and amount. fast-check makes the values up, and when a rule fails it prints the
// smallest case that breaks it, with the seed and path that run the same case again.

const anyDate = fc.integer({ min: 0, max: 73_000 }).map((days) => addDays('1950-01-01', days));
// Half of the dates are the last of a month, where months of different lengths go wrong.
const date = fc.oneof(
    anyDate,
    anyDate.map((day) => monthRange(day.slice(0, 7)).to),
);
const schedule = fc.record(
    { start: date, repeat: fc.constantFrom(...REPEATS), end: date },
    { requiredKeys: ['start', 'repeat'] },
);
const amount = fc.integer({ min: 1, max: 10_000_000 });
const transaction = fc
    .record({
        kind: fc.constantFrom('expense' as const, 'income' as const, 'transfer' as const),
        amount,
        day: fc.integer({ min: 0, max: 364 }),
        isSwapped: fc.boolean(),
    })
    .map(({ kind, amount, day, isSwapped }): Transaction => ({
        id: 'any',
        kind,
        amount,
        date: addDays('2026-01-01', day),
        category: 'other',
        note: '',
        accountId: isSwapped ? 'bank' : 'cash',
        ...(kind === 'transfer' ? { toAccountId: isSwapped ? 'cash' : 'bank' } : {}),
    }));

describe('dates', () => {
    it('come back when the same days are added and taken away', async () => {
        await fc.assert(
            fc.property(date, fc.integer({ min: -4000, max: 4000 }), (start, days) => {
                expect(addDays(addDays(start, days), -days)).toBe(start);
                expect(daysBetween(start, addDays(start, days))).toBe(days);
            }),
        );
    });

    it('keep their day when months are added, or take the last day of a shorter month', async () => {
        await fc.assert(
            fc.property(date, fc.integer({ min: -240, max: 240 }), (start, months) => {
                const from = parts(start);
                const to = parts(addMonths(start, months));

                expect((to.year - from.year) * 12 + to.month - from.month).toBe(months);
                expect(to.day).toBe(Math.min(from.day, daysInMonth(to.year, to.month)));
            }),
        );
    });
});

describe('repeating dates', () => {
    it('stay in order, inside the range and before the end', async () => {
        await fc.assert(
            fc.property(schedule, date, fc.integer({ min: 0, max: 800 }), (rule, from, length) => {
                const to = addDays(from, length);
                const dates = occurrences(rule, from, to);

                expect(dates).toEqual([...new Set(dates)].sort());
                for (const item of dates) {
                    expect(item >= from && item <= to && item >= rule.start).toBe(true);
                    expect(rule.end === undefined || item <= rule.end).toBe(true);
                }
            }),
        );
    });

    it('are the same for a whole range and for its two parts', async () => {
        await fc.assert(
            fc.property(
                schedule,
                date,
                fc.integer({ min: 0, max: 800 }),
                fc.integer({ min: 0, max: 800 }),
                (rule, from, first, second) => {
                    const middle = addDays(from, first);
                    const to = addDays(middle, second + 1);

                    expect([...occurrences(rule, from, middle), ...occurrences(rule, addDays(middle, 1), to)]).toEqual(
                        occurrences(rule, from, to),
                    );
                },
            ),
        );
    });
});

describe('money', () => {
    it('reads every amount that it writes', async () => {
        await fc.assert(
            fc.property(amount, fc.constantFrom(...CURRENCIES), (minor, currency) => {
                const shown = formatMoney(minor, currency);

                expect(parseAmount(shown.replace(/[^\d.,-]/g, ''))).toBe(minor);
            }),
        );
    });

    it('never appears or goes away when it moves between accounts', async () => {
        const accounts = (['cash', 'bank'] as const).map((id) => ({ id, name: id, type: id, opening: 0 }));

        await fc.assert(
            fc.property(fc.array(transaction), (transactions) => {
                const held = accounts.reduce((sum, account) => sum + balance(account, transactions), 0);
                const { net } = yearSummary({ ...emptyData(), transactions }, '2026');

                expect(held).toBe(net);
            }),
        );
    });

    it('spent in a month is the sum of its categories', async () => {
        await fc.assert(
            fc.property(fc.array(transaction), fc.integer({ min: 1, max: 12 }), (transactions, number) => {
                const month = `2026-${String(number).padStart(2, '0')}`;
                const { expense, byCategory } = monthSummary({ ...emptyData(), transactions }, month);
                const { from, to } = monthRange(month);
                const spent = transactions.filter(
                    (item) => item.kind === 'expense' && item.date >= from && item.date <= to,
                );

                expect(expense).toBe(spent.reduce((sum, item) => sum + item.amount, 0));
                expect(byCategory.reduce((sum, item) => sum + item.amount, 0)).toBe(expense);
            }),
        );
    });
});
