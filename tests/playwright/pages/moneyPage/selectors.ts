import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

const selectors = (page: Page) => ({
    ...shellSelectors(page),
    newBillBtn: page.locator('[data-test="money-new-bill"]'),
    newTxBtn: page.locator('[data-test="money-new-tx"]'),
    monthPrev: page.locator('[data-test="money-month-prev"]'),
    monthLabel: page.locator('[data-test="money-month-label"]'),
    monthNext: page.locator('[data-test="money-month-next"]'),
    monthCurrent: page.locator('[data-test="money-month-current"]'),
    monthAll: page.locator('[data-test="money-month-all"]'),
    filterTypeBtn: page.locator('[data-test="money-filter-type"]'),
    filterTypeOption: (value: string) => page.locator(`[data-test="money-opt-type-${value}"]`),
    filterCategoryBtn: page.locator('[data-test="money-filter-category"]'),
    filterCategoryOption: (value: string) => page.locator(`[data-test="money-opt-category-${value}"]`),
    filterReset: page.locator('[data-test="money-filter-reset"]'),
    accountsGrid: page.locator('[data-test="money-accounts-grid"]'),
    accountTiles: page.locator('[data-test="money-account-tile"]'),
    accountTile: (name: string) => page.locator('[data-test="money-account-tile"]', { hasText: name }),
    ledgerCard: page.locator('[data-test="ledger-card"]'),
    ledgerRows: page.locator('[data-test="ledger-row"]'),
    ledgerRow: (text: string) => page.locator('[data-test="ledger-row"]', { hasText: text }),
    editTx: (text: string) =>
        page.locator('[data-test="ledger-row"]', { hasText: text }).getByRole('button', { name: 'Edit transaction' }),
    deleteTx: (text: string) =>
        page.locator('[data-test="ledger-row"]', { hasText: text }).getByRole('button', { name: 'Delete transaction' }),
    pager: page.locator('[data-test="pager-money"]'),
    prevPage: page.locator('[data-test="subpage-prev-money"]'),
    nextPage: page.locator('[data-test="subpage-next-money"]'),
    // Month page
    due: (name: string) => page.locator('[data-test="due-row"]', { hasText: name }), // one payment of the month
    monthTotal: (name: 'income' | 'expense' | 'net' | 'to-pay') => page.locator(`[data-test="month-${name}"]`),
    yearRow: (month: string) => page.locator('[data-test="year-row"]', { hasText: month }), // one month, such as "Jun"
    nextMonth: page.getByRole('button', { name: 'Next month', exact: true }),
    // Modal fields
    txAmountInput: page.locator('[data-test="tx-amount"]'),
    txNoteInput: page.locator('[data-test="tx-note"]'),
    customAccountName: page.locator('[data-test="custom-account-name"]'),
    customToAccountName: page.locator('[data-test="custom-to-account-name"]'),
    customCategoryName: page.locator('[data-test="custom-category-name"]'),
    billTitleInput: page.locator('[data-test="bill-title"]'),
    billAmountInput: page.locator('[data-test="bill-amount"]'),
});

export default selectors;
