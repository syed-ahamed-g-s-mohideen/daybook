import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import { MoneyPage } from '@pw/pages/moneyPage/moneyPage';
import { NotesPage } from '@pw/pages/notesPage/notesPage';
import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { ROUTES } from '@pw/utils/routes';
import { expect, test } from '@pw/fixtures/test';

// Each theme as it is picked, and the one that a device set to dark gets when none is picked.
const THEMES = [
    { theme: 'forest', picked: '', colorScheme: 'light' },
    { theme: 'espresso', picked: 'espresso', colorScheme: 'light' },
    { theme: 'midnight', picked: '', colorScheme: 'dark' },
] as const;

const SCREENS = [
    { screen: 'computer', width: 1280 },
    { screen: 'phone', width: 375 },
];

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
            // Test Description: each chapter with sample data has no WCAG 2.0, 2.1 or 2.2 A or AA violation.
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
            const money = new MoneyPage(page);
            await money.open();

            await money.addTransaction({
                kind: 'transfer',
                amount: '1',
                account: 'Bank',
                toAccount: 'Bank',
                note: 'x',
            });
            await expect(money.selectors.modalError).toBeVisible();

            await verifyAccessible(page);
        });

        // Test Description: the empty Today banner has no accessibility violation.
        test('empty Today is accessible', { tag: '@regression' }, async ({ page }) => {
            const today = new TodayPage(page);
            await today.open();
            await expect(today.selectors.emptyBanner).toBeVisible();

            await verifyAccessible(page);
        });

        // Test Description: the Edit Sticker Note modal has no accessibility violation.
        test('a note open in edit mode is accessible', { tag: '@regression' }, async ({ page, api }) => {
            await api.loadSample();
            const notes = new NotesPage(page);
            await notes.open();

            await notes.openEdit('Book list');
            await expect(notes.selectors.modalHeading).toHaveText('Edit Sticker Note');

            await verifyAccessible(page);
        });

        // Test Description: behind the closed cover nothing can take the focus, on a computer and on a phone.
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
            await expect(ROUTES[0].ready(page).first()).toBeVisible();

            await verifyAccessible(page);
        });
    });
}
