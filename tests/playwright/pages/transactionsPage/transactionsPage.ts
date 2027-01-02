import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import type { EntryOptions, TransactionForm } from '../../../forms';
import selectors from './selectors';

type EntryOrigin = EntryOptions & { from?: 'money' | 'today' };
type LedgerControls = {
    reset?: boolean;
    month?: 'prev' | 'next' | 'current' | 'all';
    type?: 'all' | 'expense' | 'income' | 'transfer';
    category?: string;
    page?: 'prev' | 'next';
};

type LedgerExpectations = {
    month?: string;
    count?: number;
    total?: number;
    text?: string | string[];
    summary?: string | string[];
    pager?: string;
    resetVisible?: boolean;
    typeMenuOpen?: boolean;
    categoryMenuOpen?: boolean;
};

type EntryExpectations = {
    amount?: string;
    date?: string;
    account?: string;
    toAccount?: string;
    category?: string;
};

/**
 * Page object of the money ledger.
 */
export class TransactionsPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    /**
     * Binds the money ledger to a browser page.
     * @param page - Page that shows the book.
     */
    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    /**
     * Records money that was spent, received or moved.
     * @param config - The entry, as ModalPage.configureTransaction takes it.
     * @param options - Where to start and how to finish.
     * @param options.from - Page whose button opens the form.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await transactionsPage.addTransaction({ amount: '125', category: 'food' });
     */
    async addTransaction(config: TransactionForm, { from = 'money', submit = {} }: EntryOrigin = {}) {
        await this.reveal(from === 'today' ? this.selectors.newTxFromToday : this.selectors.newTxBtn);
        await (from === 'today' ? this.selectors.newTxFromToday : this.selectors.newTxBtn).click();
        await this.modal.configureTransaction(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Opens the edit dialog of an entry of the ledger.
     * @param title - Its note, or the name of its category when it has none.
     */
    async openEntry(title: string) {
        await this.reveal(this.selectors.editButton(title));
        await this.selectors.editButton(title).click();
        await this.modal.checkDialog({ heading: 'Edit Transaction' });
    }

    /**
     * Opens an entry of the ledger and changes it.
     * @param title - Note of the entry, or its category when it has none.
     * @param config - What to change.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await transactionsPage.editTransaction('Lunch', { amount: '130' });
     */
    async editTransaction(title: string, config: TransactionForm, { submit = {} }: EntryOptions = {}) {
        await this.openEntry(title);
        await this.modal.configureTransaction(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Deletes an entry of the ledger and waits until it is gone.
     * @param title - Its note, or the name of its category when it has none.
     */
    async deleteTransaction(title: string) {
        await this.reveal(this.selectors.deleteButton(title));
        await this.selectors.deleteButton(title).click();
        await expect(this.selectors.deleteButton(title)).toHaveCount(0);
    }

    /**
     * Moves the ledger through its months and pages and narrows it.
     * @param controls - What to press. A control that is left out is not touched.
     * @param controls.reset - Puts both filters back to "All".
     * @param controls.month - Month arrow, all months or current.
     * @param controls.type - Type to show.
     * @param controls.category - Category to show.
     * @param controls.page - Arrow of the pages of the list.
     * @example await transactionsPage.configureLedger({ type: 'expense' });
     */
    async configureLedger({ reset, month, type, category, page }: LedgerControls) {
        if (reset) await this.reveal(this.selectors.filterReset);
        if (month !== undefined) await this.reveal(this.selectors.monthArrow[month]);
        if (type !== undefined) await this.reveal(this.selectors.filterTypeBtn);
        if (category !== undefined) await this.reveal(this.selectors.filterCategoryBtn);
        if (reset) {
            await this.selectors.filterReset.click();
            await expect(this.selectors.filterReset).toBeHidden();
        }
        if (month !== undefined) await this.selectors.monthArrow[month].click();
        if (type !== undefined) {
            await this.selectors.filterTypeBtn.click();
            await this.selectors.filterTypeOption(type).click();
            await expect(this.selectors.typeMenu).toBeHidden();
        }
        if (category !== undefined) {
            await this.selectors.filterCategoryBtn.click();
            await this.selectors.filterCategoryOption(category).click();
            await expect(this.selectors.categoryMenu).toBeHidden();
        }
        if (page !== undefined) await (page === 'prev' ? this.selectors.prevPage : this.selectors.nextPage).click();
    }

    /**
     * Checks the month heading, the entries, the totals, the pager and the filters.
     * @param expected - Only what is given is checked.
     * @param expected.month - Month heading.
     * @param expected.count - Entries on the page that is shown.
     * @param expected.total - Entries over all pages.
     * @param expected.text - Text to find in the ledger.
     * @param expected.summary - Totals to find beside it.
     * @param expected.pager - Text of the pager.
     * @param expected.resetVisible - Whether the filters can be cleared.
     * @param expected.typeMenuOpen - Whether the list of types is open.
     * @param expected.categoryMenuOpen - Whether the list of categories is open.
     * @example await transactions.checkLedger({ month: 'June 2026', total: 3 });
     */
    async checkLedger({
        month,
        count,
        total,
        text,
        summary,
        pager,
        resetVisible,
        typeMenuOpen,
        categoryMenuOpen,
    }: LedgerExpectations) {
        if (month !== undefined) {
            await this.reveal(this.selectors.monthLabel);
            await expect(this.selectors.monthLabel).toHaveText(month);
        }
        if ([count, total, text].some((wanted) => wanted !== undefined)) await this.reveal(this.selectors.ledgerCard);
        if (count !== undefined) await expect(this.selectors.rows).toHaveCount(count);
        if (total !== undefined) {
            await expect(async () => {
                expect(await this.readPages(this.selectors.rows, 'money')).toHaveLength(total);
            }).toPass({ timeout: 10_000 });
        }
        for (const item of [text ?? []].flat()) await expect(this.selectors.ledgerCard).toContainText(item);
        if (summary !== undefined) await this.reveal(this.selectors.summaryPane);
        for (const item of [summary ?? []].flat()) await expect(this.selectors.summaryPane).toContainText(item);
        if (pager !== undefined) await expect(this.selectors.pager).toHaveAttribute('data-page', pager);
        if (resetVisible !== undefined) {
            if (resetVisible) await this.reveal(this.selectors.filterReset);
            await expect(this.selectors.filterReset).toBeVisible({ visible: resetVisible });
        }
        if (typeMenuOpen !== undefined) {
            await expect(this.selectors.typeMenu).toBeVisible({ visible: typeMenuOpen });
        }
        if (categoryMenuOpen !== undefined) {
            await expect(this.selectors.categoryMenu).toBeVisible({ visible: categoryMenuOpen });
        }
    }

    /**
     * Checks one entry of the ledger.
     * @param title - Its note, or the name of its category when it has none.
     * @param expected - Only what is given is checked.
     * @param expected.amount - Amount with its sign, such as "-₹350.50".
     * @param expected.date - Day as YYYY-MM-DD. Given together with the account.
     * @param expected.account - Account it was paid from or into.
     * @param expected.toAccount - Account a transfer went to.
     * @param expected.category - Name of its category.
     * @throws {Error} When only one of date and account is given.
     * @example await transactions.checkTransaction('ATM', { date: TODAY, account: 'Bank', toAccount: 'Cash' });
     */
    async checkTransaction(title: string, { amount, date, account, toAccount, category }: EntryExpectations) {
        await this.reveal(this.selectors.row(title));
        if ((date === undefined) !== (account === undefined)) throw new Error('Give date and account together');

        const row = this.selectors.row(title);

        await expect(row.locator(this.selectors.entryTitle)).toHaveText(title);
        if (amount !== undefined) await expect(row.locator(this.selectors.entryAmount)).toHaveText(amount);
        if (date !== undefined) {
            const accounts = toAccount === undefined ? account : `${account} → ${toAccount}`;
            await expect(row.locator(this.selectors.entryDetail)).toHaveText(`${date} · ${accounts}`);
        }
        if (category !== undefined) await expect(row.locator(this.selectors.entryCategory)).toContainText(category);
    }
}
