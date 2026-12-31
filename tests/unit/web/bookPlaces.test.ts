// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHAPTERS, pageAt, placeOf } from '../../../web/src/app/chapters';
import {
    BOOKMARK_KEY,
    LAST_PAGE_KEY,
    loadBookmark,
    loadTheme,
    reopenLastPage,
    THEME_KEY,
} from '../../../web/src/app/settings';
import { detectViewportMode, needsAccounts } from '../../../web/src/app/viewport';
import { MONEY_PAGES, type SubPagesState, TODAY_PAGES } from '../../../web/src/book/types';
import type { ModalRequest } from '../../../web/src/modal/types';

const FIRST_PAGES: SubPagesState = { today: 0, schedule: 0, pinnedNotes: 0, notes: 0, money: 0, moneyPage: 0 };

/**
 * Says whether the device asks for dark colours, which jsdom cannot say by itself.
 * @param isDark - What it answers.
 */
function setDeviceColours(isDark: boolean) {
    vi.stubGlobal('matchMedia', () => ({ matches: isDark }));
}

beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    window.history.replaceState(null, '', '/');
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('addresses of the book', () => {
    it('finds the chapter of an address, and no chapter for an unknown one', () => {
        expect(placeOf('/schedule')).toEqual({ idx: 2, sub: {} });
        expect(placeOf('/nowhere')).toEqual({ idx: -1, sub: {} });
    });

    it('finds the page within Today and Money', () => {
        expect(placeOf(TODAY_PAGES[1].to)).toEqual({ idx: 0, sub: { today: 1 } });
        expect(placeOf(MONEY_PAGES[2].to)).toEqual({ idx: 4, sub: { moneyPage: 2 } });
    });

    it('gives each page of each chapter an address that leads back to it', () => {
        for (let idx = 0; idx < CHAPTERS.length; idx++) {
            const subPages = { ...FIRST_PAGES, today: 2, moneyPage: 1 };
            expect(placeOf(pageAt(idx, subPages).to).idx).toBe(idx);
        }
        expect(pageAt(0, { ...FIRST_PAGES, today: 2 })).toBe(TODAY_PAGES[2]);
    });
});

describe('the theme', () => {
    it('keeps the one that was picked', () => {
        setDeviceColours(true);
        localStorage.setItem(THEME_KEY, 'espresso');

        expect(loadTheme()).toBe('espresso');
    });

    it('suits the device until one is picked, and when the stored one is unknown', () => {
        setDeviceColours(true);
        expect(loadTheme()).toBe('midnight');

        setDeviceColours(false);
        localStorage.setItem(THEME_KEY, 'neon');
        expect(loadTheme()).toBe('forest');
    });
});

describe('the ribbon bookmark', () => {
    it('lies on Today at first, and nowhere once it was taken out', () => {
        expect(loadBookmark()).toBe(0);

        localStorage.setItem(BOOKMARK_KEY, 'none');
        expect(loadBookmark()).toBeNull();
    });

    it('reads an address, the number that was stored before it, and falls back to Today', () => {
        for (const [stored, idx] of [
            ['/notes', 3],
            ['3', 3],
            ['/nowhere', 0],
        ] as const) {
            localStorage.setItem(BOOKMARK_KEY, stored);
            expect(loadBookmark()).toBe(idx);
        }
    });
});

describe('reopenLastPage', () => {
    it('goes to the page of the last visit when the address names none', () => {
        sessionStorage.setItem(LAST_PAGE_KEY, '/money');

        reopenLastPage();

        expect(window.location.hash).toBe('#/money');
    });

    it('leaves an address that names a page, and a first visit, as they are', () => {
        reopenLastPage();
        expect(window.location.hash).toBe('');

        window.history.replaceState(null, '', '#/notes');
        sessionStorage.setItem(LAST_PAGE_KEY, '/money');
        reopenLastPage();
        expect(window.location.hash).toBe('#/notes');
    });
});

describe('the layout', () => {
    it('is a pad on a phone and a tablet, and a book from 1024 pixels', () => {
        const modes = [390, 639, 640, 1023, 1024].map((width) => {
            window.innerWidth = width;
            return detectViewportMode();
        });

        expect(modes).toEqual(['phone', 'phone', 'tablet', 'tablet', 'pc']);
    });

    it('waits for the accounts before a form that offers them opens', () => {
        const types = ['tx', 'bill', 'task', 'ev', 'note', 'profile'] as const;

        expect(types.filter((type) => needsAccounts({ type } as ModalRequest))).toEqual(['tx', 'bill']);
    });
});
