import type { Page } from '@playwright/test';

const selectors = (page: Page) => ({
    error: page.locator('[data-test="error"]'), // failure banner
    kindSelect: page.locator('[data-test="kind"]'), // expense, income or transfer
    amountInput: page.locator('[data-test="transaction-form"] [name="amount"]'), // amount typed
    dateInput: page.locator('[data-test="transaction-form"] [name="date"]'), // day it happened
    accountSelect: page.locator('[data-test="transaction-form"] [name="accountId"]'), // paid from or into
    toAccountSelect: page.locator('[data-test="transaction-form"] [name="toAccountId"]'), // transfers only
    categorySelect: page.locator('[data-test="transaction-form"] [name="category"]'), // what it was for
    noteInput: page.locator('[data-test="transaction-form"] [name="note"]'), // short note
    addButton: page.locator('[data-test="transaction-form"] [data-test="save"]'), // saves it
    monthInput: page.locator('[data-test="month"]'), // month listed
    rows: page.locator('[data-test="transaction"]'), // one row per transaction
    row: (note: string) => page.locator('[data-test="transaction"]', { hasText: note }), // one transaction
    amount: (note: string) =>
        page.locator('[data-test="transaction"]', { hasText: note }).locator('[data-test="amount"]'), // its amount
    deleteButton: (note: string) => page.getByRole('button', { name: `Delete ${note}`, exact: true }), // removes it
    empty: page.locator('[data-test="transactions"] [data-test="empty"]'), // nothing this month
});

export default selectors;
