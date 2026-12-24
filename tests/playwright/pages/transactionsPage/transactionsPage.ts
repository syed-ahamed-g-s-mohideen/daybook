import { expect, type Page } from '@playwright/test';
import selectors from './selectors';

type NewTransaction = {
    kind?: 'expense' | 'income' | 'transfer';
    amount: string;
    account: string;
    toAccount?: string;
    category?: string;
    date?: string;
    note: string;
};

/** Purchases, income and transfers of a month. */
export class TransactionsPage {
    readonly selectors: ReturnType<typeof selectors>;

    constructor(private readonly page: Page) {
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/money/transactions');

    /**
     * @param item - What to record, with accounts given by name.
     */
    async add({ kind = 'expense', amount, account, toAccount, category, date, note }: NewTransaction) {
        await this.selectors.kindSelect.selectOption(kind);
        await this.selectors.amountInput.fill(amount);
        if (date) await this.selectors.dateInput.fill(date);
        await this.selectors.accountSelect.selectOption({ label: account });
        if (toAccount) await this.selectors.toAccountSelect.selectOption({ label: toAccount });
        if (category) await this.selectors.categorySelect.selectOption(category);
        await this.selectors.noteInput.fill(note);
        await this.selectors.addButton.click();
    }

    chooseMonth = (month: string) => this.selectors.monthInput.fill(month);

    deleteTransaction = (note: string) => this.selectors.deleteButton(note).click();

    /**
     * @param note - Transaction to read.
     * @param amount - Text of its amount, with sign.
     */
    async verifyAmount(note: string, amount: string) {
        await expect(this.selectors.amount(note)).toHaveText(amount);
    }
}
