import { BASE_URL } from '../../utils/browser';
import { contentsOf, verifyShows, verifyText, visible } from '../../utils/element';
import { BookShell } from '../bookShell/bookShell';
import selectors from './selectors';

type OverviewExpectations = {
    netWorth?: string;
    cashFlow?: string;
    accounts?: { name: string; balance: string }[];
    categories?: { name: string; amount: string }[];
};

/**
 * Dashboard overview: net worth, cash flow, accounts and categories.
 */
export class OverviewPage extends BookShell {
    /**
     * Opens the money overview page.
     */
    async open() {
        await this.driver.get(`${BASE_URL}/#/dashboard`);
        await visible(this.driver, selectors.netWorth);
    }

    /**
     * Checks totals, and the amount that stands beside an account or a category.
     * @param expected - Only what is given is checked.
     * @param expected.netWorth - All accounts together.
     * @param expected.cashFlow - Received less spent in the period.
     * @param expected.accounts - Names with the balance on the same line.
     * @param expected.categories - Names with the amount on the same line.
     * @example await overview.checkSummary({ netWorth: '₹1,750.00', cashFlow: '+₹1,750.00' });
     */
    async checkSummary({ netWorth, cashFlow, accounts, categories }: OverviewExpectations) {
        if (netWorth !== undefined) await verifyText(this.driver, selectors.netWorthFigure, netWorth);
        if (cashFlow !== undefined) await verifyText(this.driver, selectors.cashFlowFigure, cashFlow);
        const accountLines = accounts?.map(({ name, balance }) => ({ name, amount: balance }));
        if (accountLines) await this.checkLines(selectors.accountLines, accountLines);
        if (categories) await this.checkLines(selectors.categoryLines, categories);
    }

    /**
     * Checks that each name stands on a line together with its amount.
     * @param css - The lines of a card.
     * @param expected - Names and amounts.
     */
    private async checkLines(css: string, expected: { name: string; amount: string }[]) {
        /**
         * Reads what the summary shows now.
         * @returns Its parts.
         */
        const read = async () => {
            const lines = await contentsOf(this.driver, css);

            return expected.map(({ name, amount }) =>
                lines.some((line) => line.includes(name) && line.endsWith(amount)),
            );
        };

        await verifyShows(
            this.driver,
            read,
            expected.map(() => true),
        );
    }
}
