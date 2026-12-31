import { CHAPTERS } from './chapters';

export type BookTheme = 'forest' | 'espresso' | 'midnight';

export const THEME_CYCLE: { id: BookTheme; label: string; icon: string }[] = [
    { id: 'forest', label: 'Forest', icon: '🌿' },
    { id: 'espresso', label: 'Espresso', icon: '☕' },
    { id: 'midnight', label: 'Midnight', icon: '🌙' },
];

export const THEME_KEY = 'daybook:theme';
export const BOOKMARK_KEY = 'daybook:bookmark';
export const LAST_PAGE_KEY = 'daybook:last-page';

/**
 * Loads the theme that was picked, or the one that suits the device.
 * @returns Valid book theme id.
 */
export function loadTheme(): BookTheme {
    const saved = localStorage.getItem(THEME_KEY);
    const picked = THEME_CYCLE.find(({ id }) => id === saved);
    // Until the person picks one, the book is dark where the device is.
    return picked?.id ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'midnight' : 'forest');
}

/**
 * Loads the persisted silk-ribbon bookmarked chapter index (defaults to 0 = Today).
 * @returns Chapter index or null when unplaced.
 */
export function loadBookmark(): number | null {
    const raw = localStorage.getItem(BOOKMARK_KEY);
    if (raw === null) return 0;
    if (raw === 'none') return null;
    // It was a number before it was an address.
    const idx = CHAPTERS.findIndex(({ to }, index) => raw === to || raw === String(index));
    return Math.max(0, idx);
}

/**
 * The cover is for the first visit of a browser session. A later visit without a page in its address goes on where the
 * last one was.
 */
export function reopenLastPage() {
    const last = sessionStorage.getItem(LAST_PAGE_KEY);
    if (last && window.location.hash.length < 2) window.history.replaceState(null, '', `#${last}`);
}
