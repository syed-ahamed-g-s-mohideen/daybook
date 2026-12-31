import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import selectors from './selectors';

/** Chapter 02 — Dashboard: overview, account/range filters, net worth, cash flow, and category breakdown. */
export class DashboardPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/dashboard');

    selectRange = (id: 'month' | '3m' | 'year' | 'all' | 'custom') => this.selectors.rangeFilter(id).click();

    selectAccount = (name: string) => this.selectors.accountFilter(name).click();

    async verifyNetWorth(amount: string) {
        await expect(this.selectors.netWorth).toContainText(amount);
    }
}
