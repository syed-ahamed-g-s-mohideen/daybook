import { By, type WebDriver } from 'selenium-webdriver';
import { BASE_URL } from '../../utils/browser';
import { click, clickWithText, fill, textsOf, verifyShows, visible, withText } from '../../utils/element';
import selectors from './selectors';

export type NewTransaction = {
    kind: 'expense' | 'income' | 'transfer';
    amount: string;
    account: string;
    toAccount?: string;
    category: string;
    note: string;
};

/** Purchases, income and transfers of this month. */
export class TransactionsPage {
    /** @param driver - The browser. */
    constructor(private readonly driver: WebDriver) {}

    /** Goes to the transactions tab. */
    async open() {
        await this.driver.get(`${BASE_URL}/#/money/transactions`);
        await visible(this.driver, selectors.amount);
    }

    /**
     * Records a transaction dated today and waits until it is listed.
     * @param entry - What to record.
     */
    async add({ kind, amount, account, toAccount, category, note }: NewTransaction) {
        await clickWithText(this.driver, selectors.kindOption, kind);
        await clickWithText(this.driver, selectors.accountOption, account);
        if (toAccount) await clickWithText(this.driver, selectors.toAccountOption, toAccount);
        await clickWithText(this.driver, selectors.categoryOption, category);
        await fill(this.driver, selectors.amount, amount);
        await fill(this.driver, selectors.note, note);
        await click(this.driver, selectors.save);
        await withText(this.driver, selectors.transaction, note);
    }

    /** @param note - Transaction to delete. */
    async delete(note: string) {
        const row = await withText(this.driver, selectors.transaction, note);

        await row.findElement(By.css(selectors.remove)).click();
    }

    /** @param rows - Every row as shown, oldest entry first. */
    async verifyTransactions(rows: string[]) {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.transaction), rows);
    }
}
