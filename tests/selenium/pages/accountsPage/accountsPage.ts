import { By, type WebDriver } from 'selenium-webdriver';
import { BASE_URL } from '../../utils/browser';
import { click, clickWithText, fill, textsOf, verifyShows, visible, withText } from '../../utils/element';
import selectors from './selectors';

/** Where the money is kept, with each balance. */
export class AccountsPage {
    /** @param driver - The browser. */
    constructor(private readonly driver: WebDriver) {}

    /** Goes to the accounts tab. */
    async open() {
        await this.driver.get(`${BASE_URL}/#/money/accounts`);
        await visible(this.driver, selectors.name);
    }

    /**
     * @param name - Account name.
     * @param type - cash, bank, card or savings.
     * @param opening - Opening balance, such as "1000".
     */
    async addAccount(name: string, type: string, opening: string) {
        await fill(this.driver, selectors.name, name);
        await clickWithText(this.driver, selectors.typeOption, type);
        await fill(this.driver, selectors.opening, opening);
        await click(this.driver, selectors.save);
        await withText(this.driver, selectors.account, name);
    }

    /** @param name - Account to delete. */
    async deleteAccount(name: string) {
        const account = await withText(this.driver, selectors.account, name);

        await account.findElement(By.css(selectors.remove)).click();
    }

    /** @param rows - Every account as shown, such as "Wallet ₹500.00". */
    async verifyAccounts(rows: string[]) {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.account), rows);
    }

    /** @param message - Why the last change was refused. */
    async verifyError(message: string) {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.error), [message]);
    }
}
