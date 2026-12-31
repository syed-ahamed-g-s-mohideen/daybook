import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

const selectors = (page: Page) => ({
    ...shellSelectors(page),
    accountFilterAll: page.locator('[data-test="dash-acc-all"]'),
    accountFilter: (name: string) => page.locator('button[data-test^="dash-acc-"]', { hasText: name }),
    rangeFilter: (id: 'month' | '3m' | 'year' | 'all' | 'custom') => page.locator(`[data-test="dash-range-${id}"]`),
    netWorth: page.locator('[data-test="dash-net-worth"]'),
    cashFlow: page.locator('[data-test="dash-cash-flow"]'),
    accountsCard: page.locator('[data-test="dash-accounts"]'),
    accountRow: (name: string) => page.locator('[data-test="dash-accounts"]').getByText(name, { exact: true }),
    categoriesCard: page.locator('[data-test="dash-categories"]'),
    newBillBtn: page.locator('[data-test="dash-new-bill"]'),
});

export default selectors;
