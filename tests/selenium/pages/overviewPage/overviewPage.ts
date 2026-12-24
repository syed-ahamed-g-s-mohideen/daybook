import { By, type WebDriver } from 'selenium-webdriver';
import { BASE_URL } from '../../utils/browser';
import { textsOf, verifyShows, withText } from '../../utils/element';
import selectors from './selectors';

export type Totals = { received: string; spent: string; leftOver: string; toPay: string };

/** This month's money at a glance. */
export class OverviewPage {
    /** @param driver - The browser. */
    constructor(private readonly driver: WebDriver) {}

    /** Goes to the money overview. The totals appear once the month has loaded. */
    async open() {
        await this.driver.get(`${BASE_URL}/#/money`);
    }

    /** @param expected - The four totals as shown. */
    async verifyTotals(expected: Totals) {
        const read = async () => {
            const entries = Object.keys(expected).map(async (key) => {
                const [text] = await textsOf(this.driver, selectors[key as keyof Totals]);

                return [key, text];
            });

            return Object.fromEntries(await Promise.all(entries)) as Totals;
        };

        await verifyShows(this.driver, read, expected);
    }

    /** @param rows - Spending by category, largest first. */
    async verifyCategories(rows: string[]) {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.category), rows);
    }

    /** @param rows - What falls due this month. */
    async verifyDue(rows: string[]) {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.due), rows);
    }

    /** @param name - Due payment to mark as paid. */
    async markPaid(name: string) {
        const row = await withText(this.driver, selectors.due, name);

        await row.findElement(By.xpath(selectors.markPaid)).click();
    }

    /** @param sentence - The cost of recurring payments. */
    async verifyRecurringCost(sentence: string) {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.recurringCost), [sentence]);
    }
}
