import type { Transaction } from '../../../shared/schemas';

/**
 * Writes an amount as it is typed into a field, without currency or grouping.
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
 * Adds up entries by category, the largest first. Categories with the same total keep the order of the entries.
 * @param entries - The entries to add up.
 * @returns Each category with its total in hundredths.
 */
export function totalsByCategory(entries: Transaction[]): [category: string, total: number][] {
    const totals = new Map<string, number>();
    for (const { category, amount } of entries) totals.set(category, (totals.get(category) ?? 0) + amount);
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
}
