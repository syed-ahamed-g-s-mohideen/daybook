import { By, type WebDriver } from 'selenium-webdriver';
import { BASE_URL } from '../../utils/browser';
import {
    click,
    exists,
    fill,
    selectBookOption,
    selectBookOptionByText,
    textsOf,
    verifyShows,
    visible,
    waitGone,
    withText,
} from '../../utils/element';
import selectors from './selectors';

export type NewTransaction = {
    kind: 'expense' | 'income' | 'transfer';
    amount: string;
    account: string;
    newAccount?: boolean;
    toAccount?: string;
    newToAccount?: boolean;
    category: string;
    note: string;
};

/** Money chapter transaction modal, ledger, filters and delete actions. */
export class TransactionsPage {
    constructor(private readonly driver: WebDriver) {}

    async open() {
        await this.driver.get(`${BASE_URL}/#/money`);
        await visible(this.driver, selectors.ledgerCard);
    }

    /**
     * Records a transaction dated today via the Money modal, creating custom accounts inline when needed.
     * @param entry - What to record.
     */
    async add(entry: NewTransaction) {
        await click(this.driver, selectors.newTx);
        await visible(this.driver, selectors.modalForm);
        await selectBookOption(this.driver, 'kind', entry.kind);
        await fill(this.driver, selectors.amount, entry.amount);

        if (entry.newAccount) {
            if (!(await exists(this.driver, selectors.customAccountName))) {
                await selectBookOption(this.driver, 'account', '__custom_acc__');
            }
            await fill(this.driver, selectors.customAccountName, entry.account);
        } else {
            await selectBookOptionByText(this.driver, 'account', entry.account);
        }

        if (entry.kind === 'transfer' && entry.toAccount) {
            if (entry.newToAccount) {
                if (!(await exists(this.driver, selectors.customToAccountName))) {
                    await selectBookOption(this.driver, 'toAccount', '__custom_acc__');
                }
                await fill(this.driver, selectors.customToAccountName, entry.toAccount);
            } else {
                await selectBookOptionByText(this.driver, 'toAccount', entry.toAccount);
            }
        }

        await selectBookOption(this.driver, 'category', entry.category.toLowerCase());
        await fill(this.driver, selectors.note, entry.note);
        await click(this.driver, selectors.modalSubmit);
        await waitGone(this.driver, selectors.modalBackdrop);
        await withText(this.driver, selectors.transaction, entry.note);
    }

    /** @param note - Transaction row note to delete. */
    async delete(note: string) {
        const row = await withText(this.driver, selectors.transaction, note);

        await row.findElement(By.css(selectors.remove)).click();
    }

    async filterType(kind: 'all' | 'expense' | 'income' | 'transfer') {
        await click(this.driver, selectors.filterType);
        await click(this.driver, selectors.filterTypeOption(kind));
    }

    async filterCategory(category: string) {
        await click(this.driver, selectors.filterCategory);
        await click(this.driver, selectors.filterCategoryOption(category.toLowerCase()));
    }

    async resetFilters() {
        await click(this.driver, selectors.filterReset);
    }

    /**
     * Checks that the ledger contains a row matching every fragment (note, date, account, signed amount).
     * @param note - Unique note text identifying the row.
     * @param fragments - Expected substrings within the row.
     */
    async verifyRowContains(note: string, fragments: string[]) {
        await verifyShows(
            this.driver,
            async () => {
                const row = await withText(this.driver, selectors.transaction, note);
                const text = (await row.getText()).replace(/\s+/g, ' ');

                return fragments.every((fragment) => text.includes(fragment));
            },
            true,
        );
    }

    async verifyCount(count: number) {
        await verifyShows(this.driver, async () => (await textsOf(this.driver, selectors.transaction)).length, count);
    }
}
