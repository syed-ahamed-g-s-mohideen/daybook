import { expect, type Page } from '@playwright/test';
import selectors from './selectors';

/** The month and year at a glance. */
export class MoneyPage {
    readonly selectors: ReturnType<typeof selectors>;

    constructor(private readonly page: Page) {
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/money');

    openTab = (name: string) => this.selectors.tab(name).click();

    chooseMonth = (month: string) => this.selectors.monthInput.fill(month);

    pay = (name: string) => this.selectors.markPaid(name).click();

    /**
     * @param totals - Text of the four amounts at the top.
     * @param totals.received - Received.
     * @param totals.spent - Spent.
     * @param totals.leftOver - Left over.
     * @param totals.stillToPay - Still to pay.
     */
    async verifyTotals(totals: { received: string; spent: string; leftOver: string; stillToPay: string }) {
        await expect(this.selectors.received).toContainText(totals.received);
        await expect(this.selectors.spent).toContainText(totals.spent);
        await expect(this.selectors.leftOver).toContainText(totals.leftOver);
        await expect(this.selectors.stillToPay).toContainText(totals.stillToPay);
    }
}
