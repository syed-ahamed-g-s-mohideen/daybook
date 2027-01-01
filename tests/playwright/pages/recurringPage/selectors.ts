import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

/**
 * Builds the locators of recurring payments.
 * @param page - The page to look in.
 * @returns The locators.
 */
const selectors = (page: Page) => ({
    ...shellSelectors(page),
    openFrom: {
        today: page.locator('[data-test="open-bill-modal"]'), // + Recurring button on Today
        dashboard: page.locator('[data-test="dash-new-bill"]'), // + Recurring button on Dashboard
        money: page.locator('[data-test="money-new-bill"]'), // + Recurring button on Money
    },
    billsCard: page.locator('[data-test="bills-card"]'), // Bills Needing Action section on Today
    rows: page.locator('[data-test="bill-row"]'), // all recurring bill rows
    /**
     * Finds the row of a payment.
     * @param name - Its name, as shown.
     * @returns The locator.
     */
    row: (name: string) =>
        page.locator('[data-test="bill-row"]', {
            has: page.getByRole('button', { name: `Edit ${name}`, exact: true }),
        }), // one recurring bill row
    billDetail: 'div:first-child > div + p', // due line of a bill
    billAmount: 'div:last-child > span:first-child', // amount of a bill
    stampPaid: page.locator('[data-test="stamp-paid"]'), // PAID stamps
    /**
     * Finds one payment in the list of recurring payments.
     * @param name - Its name, as shown.
     * @returns The locator.
     */
    listed: (name: string) => page.locator('[data-test="payment-row"]', { hasText: name }),
    listedRows: page.locator('[data-test="payment-row"]'), // every payment of the Recurring page
    /**
     * Finds the list of recurring expenses, or of income.
     * @param kind - Value of the choice.
     * @returns The locator.
     */
    group: (kind: 'expense' | 'income') => page.locator(`[data-test="recurring-${kind}"]`),
    stop: '[data-test="stop"]', // ends a payment today
    cost: page.locator('[data-test="recurring-cost"]'), // what all of them cost in this year
    /**
     * Finds the button that marks a due payment as paid.
     * @param name - Its name, as shown.
     * @returns The locator.
     */
    pay: (name: string) => page.locator(`[aria-label^="Mark Paid: ${name} of "]`),
    /**
     * Finds the edit or delete button of a payment.
     * @param action - "Edit" or "Delete".
     * @param name - Its name, as shown.
     * @returns The locator.
     */
    action: (action: 'Edit' | 'Delete', name: string) =>
        page.getByRole('button', { name: `${action} ${name}`, exact: true }),
});

export default selectors;
