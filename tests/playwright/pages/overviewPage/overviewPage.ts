import { expect, type Locator, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import selectors from './selectors';

type OverviewControls = {
    account?: string;
    range?: 'month' | '3m' | 'year' | 'all' | 'custom';
    from?: string;
    to?: string;
};

type OverviewExpectations = {
    netWorth?: string;
    cashFlow?: string;
    accounts?: { name: string; balance: string }[];
    categories?: { name: string; amount: string }[];
};

/**
 * Page object of the money overview.
 */
export class OverviewPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    /**
     * Binds the dashboard to a browser page.
     * @param page - Page that shows the book.
     */
    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    /**
     * Sets the filters of the overview. A filter that is left out stays as it is.
     * @param config - What to choose.
     * @param config.account - Name of one account, or "All".
     * @param config.range - Period to show.
     * @param config.from - First day of a custom period, as YYYY-MM-DD.
     * @param config.to - Last day of a custom period, as YYYY-MM-DD.
     * @example await overview.configureOverview({ account: 'Cash', range: 'all' });
     */
    async configureOverview({ account, range, from, to }: OverviewControls) {
        if (account !== undefined) await this.press(this.selectors.accountFilter(account));
        if (range !== undefined) await this.press(this.selectors.rangeFilter(range));
        if (from !== undefined) await this.modal.chooseDate('dashFrom', from);
        if (to !== undefined) await this.modal.chooseDate('dashTo', to);
    }

    /**
     * Checks totals, and the amount that stands beside an account or a category.
     * @param expected - Only what is given is checked.
     * @param expected.netWorth - All accounts together.
     * @param expected.cashFlow - Received less spent in the period.
     * @param expected.accounts - Names with the balance on the same line.
     * @param expected.categories - Names with the amount on the same line.
     * @example await overview.checkSummary({ netWorth: '₹300.00', categories: [{ name: 'Food', amount: '₹300.00' }] });
     */
    async checkSummary({ netWorth, cashFlow, accounts, categories }: OverviewExpectations) {
        const { figure } = this.selectors;

        if (netWorth !== undefined) await expect(this.selectors.netWorth.locator(figure)).toHaveText(netWorth);
        if (cashFlow !== undefined) await expect(this.selectors.cashFlow.locator(figure)).toHaveText(cashFlow);
        for (const { name, balance } of accounts ?? []) await this.checkLine(this.selectors.accounts, name, balance);
        for (const { name, amount } of categories ?? []) await this.checkLine(this.selectors.categories, name, amount);
    }

    /**
     * Presses a filter button and waits until it is the chosen one.
     * @param button - The button.
     */
    private async press(button: Locator) {
        await this.reveal(button);
        await button.click();
        await expect(button).toHaveAttribute('aria-pressed', 'true');
    }

    /**
     * Checks the amount on the line of a card that carries a name.
     * @param card - The card.
     * @param name - Name on the line.
     * @param amount - Amount on the same line.
     */
    private async checkLine(card: Locator, name: string, amount: string) {
        const line = card.locator(this.selectors.line).filter({ hasText: name });

        await this.reveal(line);
        await expect(line).toContainText(amount);
    }
}
