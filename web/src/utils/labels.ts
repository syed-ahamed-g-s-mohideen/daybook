import type { Account, Transaction } from '../../../shared/schemas';
import { BASE_ACCOUNT_ICONS, BASE_CATEGORY_ICONS, type WorkspaceMeta } from '../profiles';

/**
 * The colours a sticky note can have, with how far its paper is turned.
 */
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

/**
 * The built-in categories of each kind of entry.
 */
export const TYPE_CATEGORIES: Record<Transaction['kind'], string[]> = {
    expense: ['food', 'groceries', 'rent', 'utilities', 'transport', 'shopping', 'health', 'entertainment', 'other'],
    income: ['salary', 'other'],
    transfer: ['other'],
};

/**
 * Writes a category or other key with a capital first letter.
 * @param text - The key.
 * @returns The key as it is shown.
 */
export function displayLabel(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Finds the icon of a category, built in or added by the person.
 * @param cat - Name of the category, in any case.
 * @param meta - Icons that the workspace has chosen.
 * @returns The icon, or a tag when none was chosen.
 */
export function iconForCategory(cat: string, meta: WorkspaceMeta): string {
    const key = cat.toLowerCase();
    return meta.categoryIcons[key] ?? BASE_CATEGORY_ICONS[key] ?? '🏷️';
}

/**
 * Finds the icon of an account.
 * @param account - The account.
 * @param meta - Icons that the workspace has chosen.
 * @returns The chosen icon, or the one of its type.
 */
export function iconForAccount(account: Account, meta: WorkspaceMeta): string {
    return meta.accountIcons[account.id] ?? BASE_ACCOUNT_ICONS[account.type];
}
