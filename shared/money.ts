/**
 * Money is kept as a whole number of hundredths, so sums never drift.
 */

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'] as const;

export type Currency = (typeof CURRENCIES)[number];

const LOCALES: Record<Currency, string> = { INR: 'en-IN', USD: 'en-US', EUR: 'en-IE', GBP: 'en-GB' };

/**
 * @param text - What was typed, such as "1,250.50".
 * @returns The amount in hundredths, or undefined when it is not an amount.
 */
export function parseAmount(text: string) {
    const clean = text.trim().replaceAll(',', '');
    const match = /^(-?)(\d{1,10})(?:\.(\d{1,2}))?$/.exec(clean);

    if (!match) return undefined;

    const [, sign, whole, fraction = ''] = match;
    const minor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));

    return sign && minor ? -minor : minor;
}

/**
 * @param minor - Amount in hundredths.
 * @param currency - Currency to show it in.
 * @returns The amount with its symbol.
 */
export function formatMoney(minor: number, currency: Currency) {
    return new Intl.NumberFormat(LOCALES[currency], { style: 'currency', currency }).format(minor / 100);
}
