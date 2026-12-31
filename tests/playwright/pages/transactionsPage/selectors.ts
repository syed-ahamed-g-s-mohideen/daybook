import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

const selectors = (page: Page) => ({
    ...shellSelectors(page),
    newTxBtn: page.locator('[data-test="money-new-tx"]'), // + Transaction button on Money
    todayNewTxBtn: page.locator('[data-test="open-tx-modal"]'), // + Tx shortcut on Today
    monthPrev: page.locator('[data-test="money-month-prev"]'), // previous month arrow
    monthLabel: page.locator('[data-test="money-month-label"]'), // active month heading
    monthNext: page.locator('[data-test="money-month-next"]'), // next month arrow
    monthCurrent: page.locator('[data-test="money-month-current"]'), // jump back to current month
    monthAll: page.locator('[data-test="money-month-all"]'), // All Months toggle
    filterTypeBtn: page.locator('[data-test="money-filter-type"]'), // type filter dropdown trigger
    filterTypeOption: (value: string) => page.locator(`[data-test="money-opt-type-${value}"]`), // type filter option
    filterCategoryBtn: page.locator('[data-test="money-filter-category"]'), // category filter dropdown trigger
    filterCategoryOption: (value: string) => page.locator(`[data-test="money-opt-category-${value}"]`), // category filter option
    filterReset: page.locator('[data-test="money-filter-reset"]'), // resets type & category filters
    ledgerCard: page.locator('[data-test="ledger-card"]'), // ledger container
    rows: page.locator('[data-test="ledger-row"]'), // visible transaction rows
    row: (text: string) => page.locator('[data-test="ledger-row"]', { hasText: text }), // one transaction row
    editButton: (text: string) =>
        page.locator('[data-test="ledger-row"]', { hasText: text }).getByRole('button', { name: 'Edit transaction' }), // opens Edit modal
    deleteButton: (text: string) =>
        page.locator('[data-test="ledger-row"]', { hasText: text }).getByRole('button', { name: 'Delete transaction' }), // deletes transaction
    pager: page.locator('[data-test="pager-money"]'), // ledger pagination bar
    prevPage: page.locator('[data-test="subpage-prev-money"]'), // previous ledger page
    nextPage: page.locator('[data-test="subpage-next-money"]'), // next ledger page
    // Modal fields
    amountInput: page.locator('[data-test="tx-amount"]'),
    noteInput: page.locator('[data-test="tx-note"]'),
    customAccountName: page.locator('[data-test="custom-account-name"]'),
    customToAccountName: page.locator('[data-test="custom-to-account-name"]'),
    customCategoryName: page.locator('[data-test="custom-category-name"]'),
});

export default selectors;
