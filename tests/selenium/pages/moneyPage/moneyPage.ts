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

/** Chapter 05 — Money: accounts grid, month/type/category filters, transaction ledger and modals. */
export class MoneyPage {
    constructor(private readonly driver: WebDriver) {}

    async open() {
        await this.driver.get(`${BASE_URL}/#/money`);
        await visible(this.driver, selectors.ledgerCard);
    }

    /**
     * Records a transaction dated today via the Money modal, creating custom accounts inline when needed.
     * @param entry - Transaction details.
     */
    async addTransaction(entry: NewTransaction) {
        await click(this.driver, selectors.newTx);
        await visible(this.driver, selectors.modalForm);
        await selectBookOption(this.driver, 'kind', entry.kind);
        await fill(this.driver, selectors.txAmount, entry.amount);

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
        await fill(this.driver, selectors.txNote, entry.note);
        await click(this.driver, selectors.modalSubmit);
        await waitGone(this.driver, selectors.modalBackdrop);
        await withText(this.driver, selectors.ledgerRow, entry.note);
    }

    /**
     * Adds a recurring expense bill from the Money chapter modal.
     * @param entry - Recurring bill details.
     * @param entry.name - Bill name.
     * @param entry.amount - Amount string.
     * @param entry.every - Recurrence cadence.
     * @param entry.category - Category slug.
     * @param entry.account - Optional account label when multiple accounts exist.
     */
    async addRecurringBill(entry: {
        name: string;
        amount: string;
        every: 'weekly' | 'monthly' | 'yearly';
        category: string;
        account?: string;
    }) {
        await click(this.driver, selectors.newBill);
        await visible(this.driver, selectors.modalForm);
        await fill(this.driver, selectors.billTitle, entry.name);
        await fill(this.driver, selectors.billAmount, entry.amount);
        await selectBookOption(this.driver, 'every', entry.every);
        await selectBookOption(this.driver, 'category', entry.category.toLowerCase());
        if (entry.account) await selectBookOptionByText(this.driver, 'billAccount', entry.account);
        await click(this.driver, selectors.modalSubmit);
        await waitGone(this.driver, selectors.modalBackdrop);
    }

    /** @param note - Ledger row note to delete. */
    async deleteTransaction(note: string) {
        const row = await withText(this.driver, selectors.ledgerRow, note);

        await row.findElement(By.css(selectors.deleteTx)).click();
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
     * Checks that an account tile shows the expected name and formatted balance.
     * @param name - Account name.
     * @param balance - Formatted balance string.
     */
    async verifyAccountBalance(name: string, balance: string) {
        await verifyShows(
            this.driver,
            async () => {
                const tiles = await textsOf(this.driver, selectors.accountTile);

                return tiles.some((text) => text.includes(name) && text.includes(balance));
            },
            true,
        );
    }

    /**
     * Checks that the ledger contains a row matching every fragment (note, date, account, signed amount).
     * @param note - Unique note text identifying the row.
     * @param fragments - Expected substrings within the row.
     */
    async verifyLedgerRowContains(note: string, fragments: string[]) {
        await verifyShows(
            this.driver,
            async () => {
                const row = await withText(this.driver, selectors.ledgerRow, note);
                const text = (await row.getText()).replace(/\s+/g, ' ');

                return fragments.every((fragment) => text.includes(fragment));
            },
            true,
        );
    }

    async verifyLedgerCount(count: number) {
        await verifyShows(this.driver, async () => (await textsOf(this.driver, selectors.ledgerRow)).length, count);
    }
}
