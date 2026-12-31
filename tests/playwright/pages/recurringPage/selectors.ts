import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

const selectors = (page: Page) => ({
    ...shellSelectors(page),
    todayNewBtn: page.locator('[data-test="open-bill-modal"]'), // + Recurring button on Today
    dashboardNewBtn: page.locator('[data-test="dash-new-bill"]'), // + Recurring button on Dashboard
    moneyNewBtn: page.locator('[data-test="money-new-bill"]'), // + Recurring button on Money
    billsCard: page.locator('[data-test="bills-card"]'), // Bills Needing Action section on Today
    rows: page.locator('[data-test="bill-row"]'), // all recurring bill rows
    row: (name: string) => page.locator('[data-test="bill-row"]', { hasText: name }), // one recurring bill row
    listed: (name: string) => page.locator('[data-test="payment-row"]', { hasText: name }), // one payment of the Recurring page
    stopButton: (name: string) => page.getByRole('button', { name: `Stop ${name}`, exact: true }), // ends that payment today
    cost: page.locator('[data-test="recurring-cost"]'), // what all of them cost in this year
    stampPaid: (name: string) =>
        page.locator('[data-test="bill-row"]', { hasText: name }).locator('[data-test="stamp-paid"]'), // PAID stamp
    payButton: (name: string) =>
        page.locator('[data-test="bill-row"]', { hasText: name }).getByRole('button', { name: 'Mark Paid' }), // marks due bill paid
    editButton: (name: string) =>
        page
            .locator('[data-test="bill-row"]', { hasText: name })
            .getByRole('button', { name: 'Edit recurring payment' }), // opens Edit modal
    deleteButton: (name: string) =>
        page
            .locator('[data-test="bill-row"]', { hasText: name })
            .getByRole('button', { name: 'Delete recurring payment' }), // deletes rule
    titleInput: page.locator('[data-test="bill-title"]'), // payment name input inside BookModal
    amountInput: page.locator('[data-test="bill-amount"]'), // amount input inside BookModal
    customCategoryName: page.locator('[data-test="custom-category-name"]'), // custom category input inside BookModal
});

export default selectors;
