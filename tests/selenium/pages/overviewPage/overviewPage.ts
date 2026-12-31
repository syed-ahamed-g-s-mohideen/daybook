import type { WebDriver } from 'selenium-webdriver';
import { BASE_URL } from '../../utils/browser';
import { click, clickWithText, verifyShows, visible } from '../../utils/element';
import selectors from './selectors';

/** Dashboard overview: net worth, cash flow, categories and account filter. */
export class OverviewPage {
    constructor(private readonly driver: WebDriver) {}

    async open() {
        await this.driver.get(`${BASE_URL}/#/dashboard`);
        await visible(this.driver, selectors.netWorth);
    }

    async filterAccount(name: string) {
        await clickWithText(this.driver, selectors.accountFilter, name);
    }

    async filterAllAccounts() {
        await click(this.driver, selectors.accountFilterAll);
    }

    async selectRange(range: 'month' | '3m' | 'year' | 'all' | 'custom') {
        await click(this.driver, selectors.range(range));
    }

    /** @param amount - Formatted Net Worth value expected on the Dashboard. */
    async verifyNetWorth(amount: string) {
        await verifyShows(
            this.driver,
            async () => (await visible(this.driver, selectors.netWorth)).getText().then((t) => t.includes(amount)),
            true,
        );
    }

    /** @param amount - Formatted Cash Flow value expected on the Dashboard. */
    async verifyCashFlow(amount: string) {
        await verifyShows(
            this.driver,
            async () => (await visible(this.driver, selectors.cashFlow)).getText().then((t) => t.includes(amount)),
            true,
        );
    }

    /** @param fragments - Category names and amounts expected in Spending by Category. */
    async verifyCategoriesContain(fragments: string[]) {
        await verifyShows(
            this.driver,
            async () => {
                const text = await (await visible(this.driver, selectors.categories)).getText();

                return fragments.every((fragment) => text.includes(fragment));
            },
            true,
        );
    }

    /** @param fragments - Account names and balances expected in the Dashboard accounts summary. */
    async verifyAccountsContain(fragments: string[]) {
        await verifyShows(
            this.driver,
            async () => {
                const text = await (await visible(this.driver, selectors.accounts)).getText();

                return fragments.every((fragment) => text.includes(fragment));
            },
            true,
        );
    }
}
