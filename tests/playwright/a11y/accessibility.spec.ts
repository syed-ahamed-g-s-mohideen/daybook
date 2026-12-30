import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { NotesPage } from '@pw/pages/notesPage/notesPage';
import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { TransactionsPage } from '@pw/pages/transactionsPage/transactionsPage';
import { ROUTES } from '@pw/utils/routes';
import { expect, test } from '@pw/fixtures/test';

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

for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(`${colorScheme} theme`, () => {
        test.use({ colorScheme });

        for (const route of ROUTES) {
            // Test Description: the page with sample data has no WCAG 2.0, 2.1 or 2.2 A or AA violation.
            test(`${route.name} is accessible`, { tag: '@regression' }, async ({ page, api }) => {
                await api.loadSample();
                await page.goto(route.path);
                await expect(route.ready(page).first()).toBeVisible();

                await verifyAccessible(page);
            });
        }

        // Test Description: the failure message and the transfer form have no violation either.
        test('a failure message is accessible', { tag: '@regression' }, async ({ page, api }) => {
            await api.loadSample();
            const transactions = new TransactionsPage(page);
            await transactions.open();

            await transactions.add({ kind: 'transfer', amount: '1', account: 'Bank', toAccount: 'Bank', note: 'x' });
            await expect(transactions.selectors.error).toBeVisible();

            await verifyAccessible(page);
        });

        // Test Description: the empty Today welcome screen has no accessibility violation.
        test('empty Today is accessible', { tag: '@regression' }, async ({ page }) => {
            const today = new TodayPage(page);
            await today.open();
            await expect(today.selectors.welcome).toBeVisible();

            await verifyAccessible(page);
        });

        // Test Description: a note open in edit mode has no accessibility violation.
        test('a note open in edit mode is accessible', { tag: '@regression' }, async ({ page, api }) => {
            await api.loadSample();
            const notes = new NotesPage(page);
            await notes.open();

            await notes.edit('Book list');
            await expect(notes.selectors.editorHeading).toHaveText('Edit note');

            await verifyAccessible(page);
        });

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
