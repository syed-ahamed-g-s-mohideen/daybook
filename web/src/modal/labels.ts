import type { Account, Transaction } from '../../../shared/schemas';
import { BASE_ACCOUNT_ICONS, BASE_CATEGORY_ICONS, type WorkspaceMeta } from '../profiles';

export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
];

export const STICKY_COLORS = [
    {
        name: 'Sunshine',
        bg: 'var(--sticky-0-bg)',
        border: 'var(--sticky-0-bd)',
        ink: 'var(--sticky-0-ink)',
        tilt: '-0.8deg',
    },
    {
        name: 'Mint',
        bg: 'var(--sticky-1-bg)',
        border: 'var(--sticky-1-bd)',
        ink: 'var(--sticky-1-ink)',
        tilt: '0.7deg',
    },
    {
        name: 'Sky',
        bg: 'var(--sticky-2-bg)',
        border: 'var(--sticky-2-bd)',
        ink: 'var(--sticky-2-ink)',
        tilt: '-0.5deg',
    },
    {
        name: 'Lavender',
        bg: 'var(--sticky-3-bg)',
        border: 'var(--sticky-3-bd)',
        ink: 'var(--sticky-3-ink)',
        tilt: '0.9deg',
    },
];

export const TYPE_CATEGORIES: Record<Transaction['kind'], string[]> = {
    expense: ['food', 'groceries', 'rent', 'utilities', 'transport', 'shopping', 'health', 'entertainment', 'other'],
    income: ['salary', 'other'],
    transfer: ['other'],
};

/**
 * Formats an ISO YYYY-MM-DD date string into "DD Mon YYYY".
 * @param iso - ISO date string.
 * @returns Human-readable short date.
 */
export function formatDisplayDate(iso?: string): string {
    if (!iso) return 'Optional date';
    const [y, m, d] = iso.split('-').map(Number);
    return `${String(d).padStart(2, '0')} ${MONTHS_SHORT[(m - 1) % 12]} ${y}`;
}

/**
 * Formats an HH:MM 24-hour time string into 12-hour "HH:MM AM/PM".
 * @param hhmm - 24-hour time string.
 * @returns Human-readable 12-hour time or "All Day".
 */
export function formatDisplayTime(hhmm?: string): string {
    if (!hhmm) return 'All Day';
    const [hRaw, min] = hhmm.split(':').map(Number);
    const period = hRaw >= 12 ? 'PM' : 'AM';
    const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
    return `${String(h12).padStart(2, '0')}:${String(min).padStart(2, '0')} ${period}`;
}

/**
 * Capitalizes a category or enum slug for display.
 * @param text - Raw category or key.
 * @returns Capitalized label.
 */
export function displayLabel(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Resolves the emoji icon for a built-in or custom category.
 * @param cat - Category name.
 * @param meta - Workspace visual metadata.
 * @returns Matching emoji icon.
 */
export function iconForCategory(cat: string, meta: WorkspaceMeta): string {
    const key = cat.toLowerCase();
    return meta.categoryIcons[key] ?? BASE_CATEGORY_ICONS[key] ?? '🏷️';
}

/**
 * Resolves the emoji icon for an account.
 * @param account - Account record.
 * @param meta - Workspace visual metadata.
 * @returns Matching emoji icon.
 */
export function iconForAccount(account: Account, meta: WorkspaceMeta): string {
    return meta.accountIcons[account.id] ?? BASE_ACCOUNT_ICONS[account.type];
}

/**
 * Formats an integer hundredths value as a plain decimal string for modal amount inputs.
 * @param cents - Amount in hundredths.
 * @returns Plain decimal string.
 */
export function centsToInput(cents: number): string {
    return (cents / 100).toFixed(2);
}
