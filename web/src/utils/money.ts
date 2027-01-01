import type { Transaction } from '../../../shared/schemas';

/**
 * Writes an amount as typed.
 * @param cents - Amount in hundredths.
 * @returns The amount with two decimals.
 */
export function centsToInput(cents: number): string {
    return (cents / 100).toFixed(2);
}

/**
 * Adds amounts up.
 * @param amounts - Amounts in hundredths.
 * @returns Their sum, which is 0 for none.
 */
export function totalOf(amounts: number[]): number {
    return amounts.reduce((sum, amount) => sum + amount, 0);
}

/**
 * Sums entries by category, largest first.
 * @param entries - The entries to add up.
 * @returns Category totals in cents.
 */
export function totalsByCategory(entries: Transaction[]): [category: string, total: number][] {
    const totals = new Map<string, number>();
    for (const { category, amount } of entries) totals.set(category, (totals.get(category) ?? 0) + amount);
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
}
