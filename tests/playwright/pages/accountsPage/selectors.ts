import type { Page } from '@playwright/test';

const selectors = (page: Page) => ({
    error: page.locator('[data-test="error"]'), // failure banner
    nameInput: page.locator('[data-test="account-form"] [name="name"]'), // account name
    typeSelect: page.locator('[data-test="account-form"] [name="type"]'), // cash, bank, card or savings
    openingInput: page.locator('[data-test="account-form"] [name="opening"]'), // opening balance
    addButton: page.locator('[data-test="account-form"] [data-test="save"]'), // saves it
    row: (name: string) => page.locator('[data-test="account"]', { hasText: name }), // one account
    balance: (name: string) =>
        page.locator('[data-test="account"]', { hasText: name }).locator('[data-test="balance"]'), // what it holds
    deleteButton: (name: string) => page.getByRole('button', { name: `Delete ${name}`, exact: true }), // removes it
    empty: page.locator('[data-test="accounts"] [data-test="empty"]'), // none yet
});

export default selectors;
