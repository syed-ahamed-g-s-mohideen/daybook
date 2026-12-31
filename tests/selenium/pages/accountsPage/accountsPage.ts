import type { WebDriver } from 'selenium-webdriver';
import { BASE_URL } from '../../utils/browser';
import { textsOf, verifyShows, visible } from '../../utils/element';
import selectors from './selectors';

/** Money chapter account tiles and balances. */
export class AccountsPage {
    constructor(private readonly driver: WebDriver) {}

    async open() {
        await this.driver.get(`${BASE_URL}/#/money`);
        await visible(this.driver, selectors.grid);
    }

    /**
     * Checks that an account tile shows the expected name and formatted balance.
     * @param name - Account name (matched case-insensitively because tile labels are styled uppercase).
     * @param balance - Formatted balance string.
     */
    async verifyAccountBalance(name: string, balance: string) {
        const needle = name.toLowerCase();

        await verifyShows(
            this.driver,
            async () => {
                const tiles = await textsOf(this.driver, selectors.account);

                return tiles.some((text) => text.toLowerCase().includes(needle) && text.includes(balance));
            },
            true,
        );
    }

    /**
     * Verifies that every expected account and formatted balance is shown among the account tiles.
     * @param expected - Accounts with their formatted balances.
     */
    async verifyAccounts(expected: Array<{ name: string; balance: string }>) {
        await verifyShows(
            this.driver,
            async () => {
                const tiles = await textsOf(this.driver, selectors.account);

                return expected.every(({ name, balance }) =>
                    tiles.some((text) => text.toLowerCase().includes(name.toLowerCase()) && text.includes(balance)),
                );
            },
            true,
        );
    }

    async verifyCount(count: number) {
        await verifyShows(this.driver, async () => (await textsOf(this.driver, selectors.account)).length, count);
    }
}
