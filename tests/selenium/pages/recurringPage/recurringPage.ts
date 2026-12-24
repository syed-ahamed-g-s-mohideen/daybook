import { By, type WebDriver } from 'selenium-webdriver';
import { BASE_URL } from '../../utils/browser';
import { click, clickWithText, fill, textsOf, verifyShows, visible, withText } from '../../utils/element';
import selectors from './selectors';

/** Payments that come round again. */
export class RecurringPage {
    /** @param driver - The browser. */
    constructor(private readonly driver: WebDriver) {}

    /** Goes to the recurring tab. */
    async open() {
        await this.driver.get(`${BASE_URL}/#/money/recurring`);
        await visible(this.driver, selectors.name);
    }

    /**
     * Adds a monthly expense that starts today.
     * @param name - Payment name.
     * @param amount - Amount, such as "1200".
     * @param account - Account that pays.
     * @param category - Category.
     */
    async addMonthly(name: string, amount: string, account: string, category: string) {
        await fill(this.driver, selectors.name, name);
        await fill(this.driver, selectors.amount, amount);
        await clickWithText(this.driver, selectors.accountOption, account);
        await clickWithText(this.driver, selectors.categoryOption, category);
        await click(this.driver, selectors.save);
        await withText(this.driver, selectors.payment, name);
    }

    /** @param name - Payment to end today. */
    async stop(name: string) {
        const row = await withText(this.driver, selectors.payment, name);

        await row.findElement(By.xpath(selectors.stop)).click();
    }

    /** @param name - Payment to delete. */
    async delete(name: string) {
        const row = await withText(this.driver, selectors.payment, name);

        await row.findElement(By.css(selectors.remove)).click();
    }

    /** @param rows - Every payment as shown. */
    async verifyPayments(rows: string[]) {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.payment), rows);
    }

    /** Checks that the list says it is empty. */
    async verifyNoPayments() {
        await this.verifyPayments([]);
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.empty), ['No recurring payments yet.']);
    }
}
