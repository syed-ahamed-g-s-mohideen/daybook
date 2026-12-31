import type { EntryOptions, TransactionForm } from '../../../forms';
import { BASE_URL } from '../../utils/browser';
import { click, verifyContains, verifyCount, verifyRow, visible, waitGone } from '../../utils/element';
import { BookShell } from '../bookShell/bookShell';
import selectors from './selectors';

type LedgerControls = { reset?: boolean; type?: 'all' | 'expense' | 'income' | 'transfer'; category?: string };

type EntryExpectations = { amount?: string; date?: string; account?: string; toAccount?: string; category?: string };

/**
 * Money chapter transaction dialog, ledger, filters and delete actions.
 */
export class TransactionsPage extends BookShell {
    /**
     * Opens the Money page.
     */
    async open() {
        await this.driver.get(`${BASE_URL}/#/money`);
        await visible(this.driver, selectors.ledgerCard);
    }

    /**
     * Records money that was spent, received or moved.
     * @param config - The transaction, as ModalPage.configureTransaction takes it.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await transactions.addTransaction({ amount: '250', account: 'Bank', category: 'food' });
     */
    async addTransaction(config: TransactionForm, { submit = {} }: EntryOptions = {}) {
        await click(this.driver, selectors.newTx);
        await this.modal.configureTransaction(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Opens the edit dialog of an entry of the ledger.
     * @param title - Its note, or the name of its category when it has none.
     */
    async openEntry(title: string) {
        await click(this.driver, selectors.button('Edit', title));
        await this.modal.checkDialog({ heading: 'Edit Transaction' });
    }

    /**
     * Deletes an entry of the ledger and waits until it is gone.
     * @param title - Its note, or the name of its category when it has none.
     */
    async deleteTransaction(title: string) {
        await click(this.driver, selectors.button('Delete', title));
        await waitGone(this.driver, selectors.button('Delete', title));
    }

    /**
     * Sets the filters of the ledger. A filter that is left out stays as it is.
     * @param config - What to do, in this order.
     * @param config.reset - Clears the filters first.
     * @param config.type - Type to filter by.
     * @param config.category - Category to filter by.
     * @example await transactions.configureLedger({ reset: true, type: 'expense' });
     */
    async configureLedger({ reset, type, category }: LedgerControls) {
        if (reset) {
            await click(this.driver, selectors.filterReset);
            await waitGone(this.driver, selectors.filterReset);
        }
        if (type !== undefined) {
            await click(this.driver, selectors.filterType);
            await click(this.driver, selectors.filterTypeOption(type));
            await waitGone(this.driver, selectors.menuType);
        }
        if (category !== undefined) {
            await click(this.driver, selectors.filterCategory);
            await click(this.driver, selectors.filterCategoryOption(category));
            await waitGone(this.driver, selectors.menuCategory);
        }
    }

    /**
     * Checks what the ledger shows.
     * @param expected - Only what is given is checked.
     * @param expected.count - Entries on the page that is shown.
     * @param expected.text - Text to find in the ledger.
     * @example await transactions.checkLedger({ count: 1, text: 'Lunch' });
     */
    async checkLedger({ count, text }: { count?: number; text?: string }) {
        if (count !== undefined) await verifyCount(this.driver, selectors.row, count);
        if (text !== undefined) await verifyContains(this.driver, selectors.ledgerCard, text);
    }

    /**
     * Checks one entry of the ledger, so that an amount or account of another row cannot pass for it.
     * @param title - Its note, or the name of its category when it has none.
     * @param expected - Only what is given is checked.
     * @param expected.amount - Amount with its sign, such as "-₹250.00".
     * @param expected.date - Day as YYYY-MM-DD. Given together with the account.
     * @param expected.account - Account it was paid from or into.
     * @param expected.toAccount - Account a transfer went to.
     * @param expected.category - Icon and name of its category.
     * @throws {Error} When only one of date and account is given.
     * @example await transactions.checkTransaction('Lunch', { amount: '-₹250.00' });
     */
    async checkTransaction(title: string, { amount, date, account, toAccount, category }: EntryExpectations) {
        if ((date === undefined) !== (account === undefined)) throw new Error('Give date and account together');

        const accounts = toAccount === undefined ? account : `${account} → ${toAccount}`;
        const detail = date === undefined ? undefined : `${date} · ${accounts}`;

        await verifyRow(this.driver, selectors.row, `Edit ${title}`, selectors.parts, {
            title,
            amount,
            detail,
            category,
        });
    }
}
