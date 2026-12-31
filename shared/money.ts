/**
 * Money is kept as a whole number of hundredths, so sums never drift.
 */

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'] as const;

export type Currency = (typeof CURRENCIES)[number];

const LOCALES: Record<Currency, string> = { INR: 'en-IN', USD: 'en-US', EUR: 'en-IE', GBP: 'en-GB' };

/**
 * Reads an amount as a person types it.
 * @param text - What was typed, such as "1,250.50".
 * @returns The amount in hundredths, or undefined when it is not an amount.
 */
export function parseAmount(text: string) {
    const typed = text.trim();
    // A comma only groups thousands (or lakhs), so "12,50" is refused rather than read as 1250.
    const grouped = /^-?\d{1,3}(,\d{2,3})*,\d{3}(\.\d*)?$/.test(typed);
    const match = /^(-?)(\d{1,10})(?:\.(\d{1,2}))?$/.exec(grouped ? typed.replaceAll(',', '') : typed);

    if (!match) return undefined;

    const [, sign, whole, fraction = ''] = match;
    const minor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));

    return sign && minor ? -minor : minor;
}

/**
 * Writes an amount as money.
 * @param minor - Amount in hundredths.
 * @param currency - Currency to write it in.
 * @returns The amount with its symbol.
 */
export function formatMoney(minor: number, currency: Currency) {
    return new Intl.NumberFormat(LOCALES[currency], { style: 'currency', currency }).format(minor / 100);
}
