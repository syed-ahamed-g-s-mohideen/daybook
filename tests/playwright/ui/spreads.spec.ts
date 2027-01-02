import { BookShell } from '@pw/pages/bookShell/bookShell';
import { verifyNoClosingRule, verifyPagesFit } from '@pw/utils/layout';
import { expect, test } from '@pw/fixtures/test';

const SPREADS = 29; // open pairs of pages in the sample book on its test date
const CHAPTERS = ['Today', 'Dashboard', 'Schedule', 'Notes', 'Money', 'Journal'];
/**
 * Writes the page numbers of one spread.
 * @param spread - Which spread, from 1.
 * @returns The numbers, as the foot of the book shows them.
 */
const numbers = (spread: number) => `p. ${spread * 2 - 1}-${spread * 2} of ${SPREADS * 2}`;

test.beforeEach(async ({ page, api }) => {
    await api.loadSample();
    // Only the book of a computer has two pages side by side.
    await page.setViewportSize({ width: 1280, height: 720 });
});

// Test Description: corner by corner, every spread is new, numbered and shows all it holds, up to the back cover.
test('every spread of the book is a new pair of pages that fits', { tag: '@regression' }, async ({ page }) => {
    // Every spread is turned and measured, and WebKit paints the bent pages in software.
    test.slow();
    const book = new BookShell(page);
    await page.goto('./#/');
    const lefts: string[] = [];
    const rights: string[] = [];

    for (let spread = 1; spread <= SPREADS; spread += 1) {
        await book.checkBook({ pages: numbers(spread) });
        await verifyPagesFit(page);
        await verifyNoClosingRule(page);
        lefts.push(await book.selectors.leftPage.innerText());
        // Without its number, which differs anyway
        rights.push((await book.selectors.rightPage.innerText()).replace(numbers(spread), ''));
        await book.selectors.peelNext.click();
    }

    await expect(book.selectors.closedCoverBack).toBeVisible();
    expect(new Set(lefts).size).toBe(SPREADS);
    expect(rights.filter((text, spread) => text === rights[spread - 1])).toEqual([]);
});

// Test Description: a long list is ruled off at the foot of the page only while it goes on over the leaf.
test('a list is ruled off until its last page', { tag: '@regression' }, async ({ page }) => {
    const book = new BookShell(page);
    await page.goto('./#/schedule');
    await book.checkBook({ pages: numbers(12), goesOn: true });

    await book.turnBook({ spreads: 3 });
    await book.checkChapter('Schedule');
    await book.checkBook({ pages: numbers(15), goesOn: false });
    await expect(book.selectors.leftPage).toContainText('Schedule, continued');

    await book.turnBook({ spreads: 1 });
    await book.checkChapter('Notes');
    await book.checkBook({ pages: numbers(16) });

    await page.goto('./#/checklists');
    await book.checkBook({ pages: numbers(6), goesOn: true });
    await book.turnBook({ spreads: 3 });
    await book.checkBook({ pages: numbers(9), goesOn: false });

    await page.goto('./#/money');
    await book.turnBook({ spreads: 2 });
    await expect(book.selectors.leftPage).toContainText('Money, continued');

    await page.goto('./#/journal');
    await book.checkBook({ pages: numbers(27), goesOn: true });
    await book.turnBook({ spreads: 2 });
    await book.checkBook({ pages: numbers(SPREADS), goesOn: false });
    await expect(book.selectors.leftPage).toContainText('Journal, continued');
});

// Test Description: a list that ends on a left page leaves the right one blank.
test('a list that ends on the left leaves the right page blank', { tag: '@regression' }, async ({ page }) => {
    const book = new BookShell(page);
    await page.goto('./#/tasks');
    await book.checkBook({ pages: numbers(3) });
    await book.turnBook({ spreads: 2 });
    await book.checkBook({ pages: numbers(5), blankPage: true, goesOn: false });

    await book.turnBook({ spreads: -1 });
    await book.checkBook({ pages: numbers(4), blankPage: false });
});

// Test Description: the tab of a chapter is part of its first page only, and waits on the left once that is turned.
test('a tab stays with the first page of its chapter', { tag: '@regression' }, async ({ page }) => {
    const book = new BookShell(page);
    await page.goto('./#/');
    await book.checkBook({ pages: numbers(1), leftTabs: [], rightTabs: CHAPTERS, joinedTabs: ['Today'] });

    await book.turnBook({ spreads: 1 });
    await book.checkBook({ leftTabs: ['Today'], rightTabs: CHAPTERS.slice(1), joinedTabs: ['Today'] });

    await book.turnBook({ spreads: 1 });
    await book.checkChapter('Today');
    await book.checkBook({ leftTabs: ['Today'], joinedTabs: [] });

    await page.goto('./#/dashboard');
    await book.checkBook({ leftTabs: ['Today'], rightTabs: CHAPTERS.slice(1), joinedTabs: ['Dashboard'] });
});

// Test Description: a tab and an address both open the first page of what they name.
test('a tab and an address open a first page', { tag: '@regression' }, async ({ page }) => {
    const book = new BookShell(page);
    await page.goto('./#/');

    await book.chapterTab('Notes').click();
    await book.checkChapter('Notes');
    await book.checkBook({ pages: numbers(16), joinedTabs: ['Notes'] });

    await page.goto('./#/money/recurring');
    await book.checkChapter('Money');
    await book.checkBook({ pages: numbers(23) });

    await book.turnBook({ spreads: 1 });
    await book.chapterTab('Money').click();
    await book.checkChapter('Money');
    await book.checkBook({ pages: numbers(18) });
});
