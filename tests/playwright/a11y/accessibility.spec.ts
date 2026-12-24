import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TransactionsPage } from '@pw/pages/transactionsPage/transactionsPage';
import { ROUTES } from '@pw/utils/routes';
import { expect, test } from '@pw/fixtures/test';

const verifyAccessible = async (page: Page) => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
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
            // Test Description: the page with sample data has no WCAG 2 A or AA violation.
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
    });
}
