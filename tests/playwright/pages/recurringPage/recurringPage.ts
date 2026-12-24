import { expect, type Page } from '@playwright/test';
import selectors from './selectors';

type NewPayment = {
    name: string;
    amount: string;
    account: string;
    kind?: 'expense' | 'income';
    category?: string;
    every?: string;
    start?: string;
    end?: string;
};

/** Payments that come round again. */
export class RecurringPage {
    readonly selectors: ReturnType<typeof selectors>;

    constructor(private readonly page: Page) {
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/money/recurring');

    /**
     * @param payment - What to add, with the account given by name.
     */
    async add({ name, amount, account, kind, category, every, start, end }: NewPayment) {
        await this.selectors.nameInput.fill(name);
        if (kind) await this.selectors.kindSelect.selectOption(kind);
        if (category) await this.selectors.categorySelect.selectOption(category);
        if (start) await this.selectors.startInput.fill(start);
        await this.selectors.amountInput.fill(amount);
        await this.selectors.accountSelect.selectOption({ label: account });
        if (every) await this.selectors.everySelect.selectOption(every);
        if (end) await this.selectors.endInput.fill(end);
        await this.selectors.addButton.click();
    }

    stop = (name: string) => this.selectors.stopButton(name).click();

    deletePayment = (name: string) => this.selectors.deleteButton(name).click();

    /**
     * @param name - Payment to read.
     * @param schedule - How often and between which dates.
     */
    async verifySchedule(name: string, schedule: string) {
        await expect(this.selectors.row(name)).toContainText(schedule);
    }
}
