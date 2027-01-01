import { CHAPTERS } from './chapters';

export type BookTheme =
    | 'forest'
    | 'espresso'
    | 'midnight'
    | 'oxblood'
    | 'navy'
    | 'saddle'
    | 'linen'
    | 'kraft'
    | 'sage'
    | 'blush'
    | 'denim'
    | 'marble'
    | 'mustard'
    | 'onyx'
    | 'indigo'
    | 'moss'
    | 'merlot'
    | 'slate';

/**
 * A theme as it is offered: its name and sign, whether it is a dark one, and the colours of its swatch.
 */
export type ThemeChoice = {
    id: BookTheme;
    label: string;
    icon: string;
    scheme: 'light' | 'dark';
    cover: string;
    paper: string;
};

/* The colours of a swatch are the cover-solid and paper-bg of the theme in themes.css. */
export const THEMES: ThemeChoice[] = [
    { id: 'forest', label: 'Forest', icon: '🌿', scheme: 'light', cover: '#0f3d3a', paper: '#fdfaf2' },
    { id: 'espresso', label: 'Espresso', icon: '☕', scheme: 'light', cover: '#382017', paper: '#fffcf5' },
    { id: 'midnight', label: 'Midnight', icon: '🌙', scheme: 'dark', cover: '#0f172a', paper: '#1b1917' },
    { id: 'oxblood', label: 'Oxblood', icon: '🍷', scheme: 'light', cover: '#530f18', paper: '#fcf8f1' },
    { id: 'navy', label: 'Navy', icon: '⚓', scheme: 'light', cover: '#182f56', paper: '#fbfaf5' },
    { id: 'saddle', label: 'Saddle', icon: '🤠', scheme: 'light', cover: '#532c0f', paper: '#fdf8ee' },
    { id: 'linen', label: 'Linen', icon: '🌾', scheme: 'light', cover: '#ded6bf', paper: '#fefcf7' },
    { id: 'kraft', label: 'Kraft', icon: '📦', scheme: 'light', cover: '#dbc19a', paper: '#fbf5e8' },
    { id: 'sage', label: 'Sage', icon: '🌱', scheme: 'light', cover: '#becbb1', paper: '#fbfcf6' },
    { id: 'blush', label: 'Blush', icon: '🌸', scheme: 'light', cover: '#e9c3c6', paper: '#fffafa' },
    { id: 'denim', label: 'Denim', icon: '👖', scheme: 'light', cover: '#20354c', paper: '#f9fafb' },
    { id: 'marble', label: 'Marble', icon: '🐚', scheme: 'light', cover: '#f0eeea', paper: '#fefefd' },
    { id: 'mustard', label: 'Mustard', icon: '🌼', scheme: 'light', cover: '#e8c262', paper: '#fffdf5' },
    { id: 'onyx', label: 'Onyx', icon: '🖤', scheme: 'dark', cover: '#18181b', paper: '#18181b' },
    { id: 'indigo', label: 'Indigo', icon: '🔮', scheme: 'dark', cover: '#282566', paper: '#1a1a2b' },
    { id: 'moss', label: 'Moss', icon: '🍃', scheme: 'dark', cover: '#283116', paper: '#1a1c16' },
    { id: 'merlot', label: 'Merlot', icon: '🍒', scheme: 'dark', cover: '#4b0d27', paper: '#1f171a' },
    { id: 'slate', label: 'Slate', icon: '🪨', scheme: 'dark', cover: '#2e3741', paper: '#1e2227' },
];

// The themes that the button at the head of a page steps through. The profile menu offers all of them.
export const THEME_CYCLE = THEMES.slice(0, 3);

export const THEME_KEY = 'daybook:theme';
export const BOOKMARK_KEY = 'daybook:bookmark';
export const LAST_PAGE_KEY = 'daybook:last-page';

/**
 * Loads the theme that was picked, or the one that suits the device.
 * @returns Valid book theme id.
 */
export function loadTheme(): BookTheme {
    const saved = localStorage.getItem(THEME_KEY);
    const picked = THEMES.find(({ id }) => id === saved);
    // Dark follows the device until one is picked.
    return picked?.id ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'midnight' : 'forest');
}

/**
 * Names the theme on the page, and whether it is a dark one, so that the styles can follow.
 * @param theme - The theme to show.
 */
export function applyTheme(theme: BookTheme) {
    const { dataset } = document.documentElement;
    dataset.theme = theme;
    dataset.scheme = THEMES.find(({ id }) => id === theme)!.scheme;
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
