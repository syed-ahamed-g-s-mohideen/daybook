import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

/**
 * Builds the locators of the money ledger.
 * @param page - The page to look in.
 * @returns The locators.
 */
const selectors = (page: Page) => ({
    ...shellSelectors(page),
    newTxBtn: page.locator('[data-test="money-new-tx"]'), // + Transaction button on Money
    newTxFromToday: page.locator('[data-test="open-tx-modal"]'), // + Transaction button on Today
    newBillBtn: page.locator('[data-test="money-new-bill"]'), // + Recurring button on Money
    monthArrow: {
        prev: page.locator('[data-test="money-month-prev"]'),
        next: page.locator('[data-test="money-month-next"]'),
        current: page.locator('[data-test="money-month-current"]'),
        all: page.locator('[data-test="money-month-all"]'),
    },
    monthLabel: page.locator('[data-test="money-month-label"]'), // active month heading
    filterTypeBtn: page.locator('[data-test="money-filter-type"]'), // type filter dropdown trigger
    /**
     * Finds a choice of the type filter.
     * @param value - Value of the choice.
     * @returns The locator.
     */
    filterTypeOption: (value: string) => page.locator(`[data-test="money-opt-type-${value}"]`),
    filterCategoryBtn: page.locator('[data-test="money-filter-category"]'), // category filter dropdown trigger
    /**
     * Finds a choice of the category filter.
     * @param value - Value of the choice.
     * @returns The locator.
     */
    filterCategoryOption: (value: string) => page.locator(`[data-test="money-opt-category-${value}"]`),
    typeMenu: page.locator('[data-test="money-menu-type"]'), // open list of types
    categoryMenu: page.locator('[data-test="money-menu-category"]'), // open list of categories
    filterReset: page.locator('[data-test="money-filter-reset"]'), // resets type & category filters
    summaryPane: page.locator('#pc-left, #pad-live'), // page with the totals of the month
    entryTitle: 'div:first-child > div > p', // note, or the category when there is none
    entryCategory: 'div:first-child > div > span', // icon and name of the category
    entryDetail: 'div:first-child > div + p', // date and accounts
    entryAmount: 'div:last-child > span', // amount with its sign
    ledgerCard: page.locator('[data-test="ledger-card"]'), // ledger container
    rows: page.locator('[data-test="ledger-row"]'), // visible transaction rows
    /**
     * Finds the row of a ledger entry.
     * @param title - Its title, as shown.
     * @returns The locator.
     */
    row: (title: string) =>
        page.locator('[data-test="ledger-row"]', {
            has: page.getByRole('button', { name: `Edit ${title}`, exact: true }),
        }), // one transaction row
    /**
     * Finds the edit button of a ledger entry.
     * @param title - Its title, as shown.
     * @returns The locator.
     */
    editButton: (title: string) => page.getByRole('button', { name: `Edit ${title}`, exact: true }),
    /**
     * Finds the delete button of a ledger entry.
     * @param title - Its title, as shown.
     * @returns The locator.
     */
    deleteButton: (title: string) => page.getByRole('button', { name: `Delete ${title}`, exact: true }),
    pager: page.locator('[data-test="pager-money"]'), // ledger pagination bar
    prevPage: page.locator('[data-test="subpage-prev-money"]'), // previous ledger page
    nextPage: page.locator('[data-test="subpage-next-money"]'), // next ledger page
});

export default selectors;
