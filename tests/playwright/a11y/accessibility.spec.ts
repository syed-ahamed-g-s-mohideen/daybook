import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import { NotesPage } from '@pw/pages/notesPage/notesPage';
import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { TransactionsPage } from '@pw/pages/transactionsPage/transactionsPage';
import { ROUTES } from '@pw/utils/routes';
import { expect, test } from '@pw/fixtures/test';
import { SAMPLE } from '../../sample';

// Each theme as it is picked, and the one that a device set to dark gets when none is picked.
const THEMES = [
    { theme: 'forest', picked: '', colorScheme: 'light' },
    { theme: 'espresso', picked: 'espresso', colorScheme: 'light' },
    { theme: 'midnight', picked: '', colorScheme: 'dark' },
    { theme: 'oxblood', picked: 'oxblood', colorScheme: 'light' },
    { theme: 'navy', picked: 'navy', colorScheme: 'light' },
    { theme: 'saddle', picked: 'saddle', colorScheme: 'light' },
    { theme: 'linen', picked: 'linen', colorScheme: 'light' },
    { theme: 'kraft', picked: 'kraft', colorScheme: 'light' },
    { theme: 'sage', picked: 'sage', colorScheme: 'light' },
    { theme: 'blush', picked: 'blush', colorScheme: 'light' },
    { theme: 'denim', picked: 'denim', colorScheme: 'light' },
    { theme: 'marble', picked: 'marble', colorScheme: 'light' },
    { theme: 'mustard', picked: 'mustard', colorScheme: 'light' },
    { theme: 'onyx', picked: 'onyx', colorScheme: 'dark' },
    { theme: 'indigo', picked: 'indigo', colorScheme: 'dark' },
    { theme: 'moss', picked: 'moss', colorScheme: 'dark' },
    { theme: 'merlot', picked: 'merlot', colorScheme: 'dark' },
    { theme: 'slate', picked: 'slate', colorScheme: 'dark' },
] as const;

const SCREENS = [
    { screen: 'computer', width: 1280 },
    { screen: 'phone', width: 375 },
];

/**
 * Checks that the page has no violation of the accessibility rules.
 * @param page - The page.
 */
const verifyAccessible = async (page: Page) => {
    const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
    const found = violations.map(({ id, impact, nodes }) => ({
        id,
        impact,
        elements: nodes.map((node) => `${node.target.join(' ')} | ${node.failureSummary}`),
    }));

    expect(found).toEqual([]);
};

for (const { theme, picked, colorScheme } of THEMES) {
    test.describe(`${theme} theme`, () => {
        test.use({ colorScheme });

        test.beforeEach(({ page }) =>
            page.addInitScript((id) => {
                if (id) window.localStorage.setItem('daybook:theme', id);
            }, picked),
        );

        test.afterEach(({ page }) => expect(page.locator('html')).toHaveAttribute('data-theme', theme));

        for (const route of ROUTES) {
            // Test Description: no WCAG A or AA violation in any chapter.
            test(`${route.name} is accessible`, { tag: '@regression' }, async ({ page, api }) => {
                await api.loadSample();
                await page.goto(route.path);
                await expect(route.ready(page).first()).toBeVisible();

                await verifyAccessible(page);
            });
        }

        // Test Description: the transaction modal validation error has no accessibility violation.
        test('a failure message is accessible', { tag: '@regression' }, async ({ page, api }) => {
            await api.loadSample();
            const money = new TransactionsPage(page);
            await money.visit('/money');

            await money.addTransaction(
                { kind: 'transfer', amount: '1', account: SAMPLE.bank, toAccount: SAMPLE.bank, note: 'x' },
                { submit: { error: 'Choose a different To Account' } },
            );

            await verifyAccessible(page);
        });

        // Test Description: the empty Today banner has no accessibility violation.
        test('empty Today is accessible', { tag: '@regression' }, async ({ page }) => {
            const today = new TodayPage(page);
            await today.visit();
            await today.checkToday({ isEmpty: true });

            await verifyAccessible(page);
        });

        // Test Description: the Edit Sticker Note modal has no accessibility violation.
        test('a note open in edit mode is accessible', { tag: '@regression' }, async ({ page, api }) => {
            await api.loadSample();
            const notes = new NotesPage(page);
            await notes.visit('/notes');

            await notes.openNote(SAMPLE.note);

            await verifyAccessible(page);
        });

        // Test Description: nothing behind the closed cover takes focus.
        for (const { screen, width } of SCREENS) {
            test(`the closed cover is accessible on a ${screen}`, { tag: '@regression' }, async ({ page, api }) => {
                await page.setViewportSize({ width, height: 800 });
                await api.loadSample();
                await page.goto('./');
                await expect(new BookShell(page).selectors.closedCoverFront).toBeVisible();

                await verifyAccessible(page);
            });
        }

        // Test Description: Today at phone width (375×800) has no accessibility violation.
        test('phone width is accessible', { tag: '@regression' }, async ({ page, api }) => {
            await page.setViewportSize({ width: 375, height: 800 });
            await api.loadSample();
            await page.goto(ROUTES[0].path);
            await new BookShell(page).reveal(ROUTES[0].ready(page));
            await expect(ROUTES[0].ready(page).first()).toBeVisible();

            await verifyAccessible(page);
        });
    });
}
