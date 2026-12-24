import { expect, type Page } from '@playwright/test';
import selectors from './selectors';

/** The first page: what needs attention today. */
export class TodayPage {
    readonly selectors: ReturnType<typeof selectors>;

    constructor(private readonly page: Page) {
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/');

    loadSample = () => this.selectors.loadSample.click();

    goTo = (name: string) => this.selectors.navLink(name).click();

    // click(), not check(): the box is redrawn from saved data.
    finishTask = (title: string) => this.selectors.dueTask(title).click();

    pay = (name: string) => this.selectors.markPaid(name).click();

    /**
     * @param spent - Text of the amount spent.
     * @param income - Text of the amount received.
     */
    async verifyMonth(spent: string, income: string) {
        await expect(this.selectors.spent).toContainText(spent);
        await expect(this.selectors.income).toContainText(income);
    }

    /**
     * @param name - Menu link that should be marked as the current page.
     */
    async verifyCurrentLink(name: string) {
        await expect(this.selectors.navLink(name)).toHaveAttribute('aria-current', 'page');
    }
}
