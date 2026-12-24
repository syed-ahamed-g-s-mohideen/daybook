import type { Page } from '@playwright/test';

const selectors = (page: Page) => ({
    error: page.locator('[data-test="error"]'), // failure banner
    nameInput: page.locator('[data-test="recurring-form"] [name="name"]'), // payment name
    kindSelect: page.locator('[data-test="recurring-form"] [name="kind"]'), // expense or income
    amountInput: page.locator('[data-test="recurring-form"] [name="amount"]'), // amount typed
    accountSelect: page.locator('[data-test="recurring-form"] [name="accountId"]'), // paid from or into
    categorySelect: page.locator('[data-test="recurring-form"] [name="category"]'), // what it is for
    everySelect: page.locator('[data-test="recurring-form"] [name="every"]'), // how often
    startInput: page.locator('[data-test="recurring-form"] [name="start"]'), // first date
    endInput: page.locator('[data-test="recurring-form"] [name="end"]'), // last date
    addButton: page.locator('[data-test="recurring-form"] [data-test="save"]'), // saves it
    row: (name: string) => page.locator('[data-test="payment"]', { hasText: name }), // one payment
    stopButton: (name: string) =>
        page.locator('[data-test="payment"]', { hasText: name }).getByRole('button', { name: 'Stop' }), // ends it today
    deleteButton: (name: string) => page.getByRole('button', { name: `Delete ${name}`, exact: true }), // removes it
    empty: page.locator('[data-test="recurring"] [data-test="empty"]'), // none yet
});

export default selectors;
