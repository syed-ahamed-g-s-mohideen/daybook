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
    // Dark follows the device until one is picked.
    return picked?.id ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'midnight' : 'forest');
}

/**
 * The page that the ribbon marks: a chapter, a page of that chapter, and a spread within it.
 */
export type Mark = { chapter: number; sub: number; page: number };

/**
 * Reads which page the ribbon marks.
 * @returns The page, or null when the ribbon is not placed.
 */
export function loadBookmark(): Mark | null {
    const raw = localStorage.getItem(BOOKMARK_KEY);
    if (raw === 'none') return null;
    const [at, sub, page] = (raw ?? '').split(':');
    // Older versions stored a chapter alone, by its address or its number.
    const chapter = CHAPTERS.findIndex(({ to }, index) => at === to || at === String(index));
    if (chapter < 0) return { chapter: 0, sub: 0, page: 0 };
    return { chapter, sub: Number(sub) || 0, page: Number(page) || 0 };
}

/**
 * Stores which page the ribbon marks.
 * @param mark - The page, or null.
 */
export function storeBookmark(mark: Mark | null) {
    const value = mark ? `${CHAPTERS[mark.chapter].to}:${mark.sub}:${mark.page}` : 'none';
    localStorage.setItem(BOOKMARK_KEY, value);
}

/**
 * Reopens the last page after the first visit of a session.
 */
export function reopenLastPage() {
    const last = sessionStorage.getItem(LAST_PAGE_KEY);
    if (last && window.location.hash.length < 2) window.history.replaceState(null, '', `#${last}`);
}
