import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

/**
 * Builds the locators of the dashboard.
 * @param page - The page to look in.
 * @returns The locators.
 */
const selectors = (page: Page) => ({
    ...shellSelectors(page),
    /**
     * Finds a choice of the account filter.
     * @param name - Its name, as shown.
     * @returns The locator.
     */
    accountFilter: (name: string) =>
        page.locator('[data-test^="dash-acc-"]').filter({ has: page.getByText(name, { exact: true }) }),
    /**
     * Finds the button of a date range.
     * @param id - Its id.
     * @returns The locator.
     */
    rangeFilter: (id: 'month' | '3m' | 'year' | 'all' | 'custom') => page.locator(`[data-test="dash-range-${id}"]`),
    netWorth: page.locator('[data-test="dash-net-worth"]'),
    cashFlow: page.locator('[data-test="dash-cash-flow"]'),
    figure: 'p:last-child', // the amount under a heading such as "Net Worth"
    accounts: page.locator('[data-test="dash-accounts"]'),
    categories: page.locator('[data-test="dash-categories"]'),
    line: 'div.flex.justify-between', // one account or category with its amount
    /**
     * Finds an account in the list of the overview.
     * @param name - Its name, as shown.
     * @returns The locator.
     */
    accountRow: (name: string) => page.locator('[data-test="dash-accounts"]').getByText(name, { exact: true }),
});

export default selectors;
