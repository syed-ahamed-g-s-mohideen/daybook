import { By, type WebDriver } from 'selenium-webdriver';
import { BASE_URL } from '../../utils/browser';
import { textsOf, verifyShows, withText } from '../../utils/element';
import selectors from './selectors';

type Totals = { received: string; spent: string; leftOver: string; toPay: string };

/** This month's money at a glance. */
export class OverviewPage {
    constructor(private readonly driver: WebDriver) {}

    async open() {
        await this.driver.get(`${BASE_URL}/#/money`); // the totals appear once the month has loaded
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

    async verifyCategories(rows: string[]) {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.category), rows);
    }

    async verifyDue(rows: string[]) {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.due), rows);
    }

    /** @param name - Due payment to mark as paid. */
    async markPaid(name: string) {
        const row = await withText(this.driver, selectors.due, name);

        await row.findElement(By.xpath(selectors.markPaid)).click();
    }

    async verifyRecurringCost(sentence: string) {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.recurringCost), [sentence]);
    }
}
