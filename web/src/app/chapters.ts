import type { ChapterMeta } from '../physics/types';
import { MONEY_PAGES, type SubPagesState, TODAY_PAGES } from '../book/types';

export const CHAPTERS: ChapterMeta[] = [
    { to: '/', label: 'Today', num: '01', icon: '☀️', tabVar: 'var(--tab-0)' },
    { to: '/dashboard', label: 'Dashboard', num: '02', icon: '📊', tabVar: 'var(--tab-1)' },
    { to: '/schedule', label: 'Schedule', num: '03', icon: '📅', tabVar: 'var(--tab-2)' },
    { to: '/notes', label: 'Notes', num: '04', icon: '📌', tabVar: 'var(--tab-3)' },
    { to: '/money', label: 'Money', num: '05', icon: '💳', tabVar: 'var(--tab-4)' },
];

/**
 * Chapters with pages that have their own address, by where the chapter is in the book.
 */
export const ADDRESSED: Record<number, { key: 'today' | 'moneyPage'; pages: { to: string; label: string }[] }> = {
    0: { key: 'today', pages: TODAY_PAGES },
    4: { key: 'moneyPage', pages: MONEY_PAGES },
};

/**
 * Finds the page an address belongs to.
 * @param path - Address after the "#".
 * @returns Position of the chapter, or -1 when there is none, and which of its pages it is.
 */
export function placeOf(path: string) {
    for (const [idx, { key, pages }] of Object.entries(ADDRESSED)) {
        const page = pages.findIndex(({ to }) => to === path);
        if (page >= 0) return { idx: Number(idx), sub: { [key]: page } };
    }
    return { idx: CHAPTERS.findIndex(({ to }) => to === path), sub: {} };
}

/**
 * Finds which page of a chapter is open.
 * @param idx - Position of the chapter.
 * @param subPages - The page that each chapter was left at.
 * @returns Its address and label.
 */
export function pageAt(idx: number, subPages: SubPagesState) {
    const place = ADDRESSED[idx];
    return place ? place.pages[subPages[place.key]] : CHAPTERS[idx];
}

export type CoverState = 'front' | 'open' | 'back';
