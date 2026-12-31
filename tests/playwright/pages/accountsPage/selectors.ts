import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

const selectors = (page: Page) => ({
    ...shellSelectors(page),
    newTxBtn: page.locator('[data-test="money-new-tx"]'), // + Transaction button where custom accounts can be created
    grid: page.locator('[data-test="money-accounts-grid"]'), // Money chapter accounts tile grid
    tiles: page.locator('[data-test="money-account-tile"]'), // all account tiles
    tile: (name: string) => page.locator('[data-test="money-account-tile"]', { hasText: name }), // one account tile
    listed: (name: string) => page.locator('[data-test="account-row"]', { hasText: name }), // one account of the Accounts page
    deleteButton: (name: string) => page.getByRole('button', { name: `Delete ${name}`, exact: true }), // deletes that account
    customAccountName: page.locator('[data-test="custom-account-name"]'), // custom account name input in BookModal
    customToAccountName: page.locator('[data-test="custom-to-account-name"]'), // custom destination account input in BookModal
    accountIcon: (icon: string) => page.getByRole('button', { name: `Account icon ${icon}` }), // custom account icon picker
    toAccountIcon: (icon: string) => page.getByRole('button', { name: `To account icon ${icon}` }), // custom destination icon picker
});

export default selectors;
