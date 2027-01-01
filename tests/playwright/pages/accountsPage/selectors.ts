import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';
import { escapeRegExp } from '../../../format';

/**
 * Builds the locators of the accounts page.
 * @param page - The page to look in.
 * @returns The locators.
 */
const selectors = (page: Page) => ({
    ...shellSelectors(page),
    tiles: page.locator('[data-test="money-account-tile"]'), // account tiles of Money
    /**
     * Finds the tile of an account.
     * @param name - Its name, as shown.
     * @returns The locator.
     */
    tile: (name: string) =>
        page.locator('[data-test="money-account-tile"]', {
            has: page.locator('p:first-child').filter({ hasText: new RegExp(` ${escapeRegExp(name)}$`) }),
        }), // the tile of one account
    tileTitle: 'p:first-child', // emoji and name of a tile
    tileBalance: 'p:last-child', // balance of a tile
    name: page.locator('[data-test="account-form"] [name="name"]'),
    type: page.locator('[data-test="account-form"] [name="type"]'),
    opening: page.locator('[data-test="account-form"] [name="opening"]'),
    save: page.locator('[data-test="account-form"] [data-test="save"]'),
    cancel: page.locator('[data-test="account-form"] [data-test="cancel"]'),
    rows: page.locator('[data-test="account-row"]'), // accounts of the Accounts page
    /**
     * Finds the row of an account.
     * @param name - Its name, as shown.
     * @returns The locator.
     */
    row: (name: string) =>
        page.locator('[data-test="account-row"]', {
            has: page.getByRole('button', { name: `Edit ${name}`, exact: true }),
        }), // one of them
    rowType: 'div > p:nth-child(2)', // kind of account, under its name
    rowBalance: '[data-test="balance"]',
    total: page.locator('[data-test="accounts-total"]'),
    card: page.locator('[data-test="accounts-card"]'),
    /**
     * Finds the edit or delete button of an account.
     * @param action - "Edit" or "Delete".
     * @param name - Its name, as shown.
     * @returns The locator.
     */
    action: (action: 'Edit' | 'Delete', name: string) =>
        page.getByRole('button', { name: `${action} ${name}`, exact: true }),
});

export default selectors;
