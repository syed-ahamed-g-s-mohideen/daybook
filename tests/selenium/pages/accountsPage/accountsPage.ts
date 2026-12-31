import { BASE_URL } from '../../utils/browser';
import { contentsOf, verifyShows, visible } from '../../utils/element';
import { BookShell } from '../bookShell/bookShell';
import selectors from './selectors';

/**
 * Money chapter account tiles and balances.
 */
export class AccountsPage extends BookShell {
    /**
     * Opens the Money page showing account balances.
     */
    async open() {
        await this.driver.get(`${BASE_URL}/#/money`);
        await visible(this.driver, selectors.grid);
    }

    /**
     * Checks the account tiles, each balance on the tile of its own account.
     * @param expected - Only what is given is checked.
     * @param expected.count - Number of tiles.
     * @param expected.accounts - Name of each account and the balance on its tile.
     * @example await accounts.checkAccounts({ count: 1, accounts: [{ name: 'Bank', balance: '₹750.00' }] });
     */
    async checkAccounts({ count, accounts }: { count?: number; accounts?: { name: string; balance: string }[] }) {
        /**
         * Reads what the account row shows now.
         * @returns Its parts.
         */
        const read = async () => {
            const titles = await contentsOf(this.driver, selectors.tileTitle);
            const balances = await contentsOf(this.driver, selectors.tileBalance);
            const names = titles.map((title) => title.replace(/^\S+ /, '')); // the emoji comes first

            return {
                count: count === undefined ? undefined : names.length,
                accounts: accounts?.map(({ name }) => ({ name, balance: balances[names.indexOf(name)] })),
            };
        };

        await verifyShows(this.driver, read, { count, accounts });
    }
}
