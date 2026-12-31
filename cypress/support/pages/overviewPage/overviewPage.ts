import modalPage from '../modalPage/modalPage';
import selectors from './selectors';

export type OverviewControls = {
    clickOutside?: boolean;
    account?: string;
    range?: 'month' | '3m' | 'year' | 'all' | 'custom';
    from?: string;
    to?: string;
};

export type OverviewExpectations = {
    netWorth?: string;
    cashFlow?: string;
    accounts?: (string | { name: string; balance: string })[];
    categories?: (string | { name: string; amount: string })[];
    leftText?: string;
    rightText?: string;
};

/**
 * The money overview page: balances, cash flow, spending categories, and date filters.
 */
class OverviewPage {
    /**
     * Sets the filters of the overview. A filter that is left out stays as it is.
     * @param config - What to choose.
     * @param config.clickOutside - Clicks beside the filters first, which closes an open calendar.
     * @param config.account - Name of one account, or "All".
     * @param config.range - Period to show.
     * @param config.from - First day of a custom period, as YYYY-MM-DD.
     * @param config.to - Last day of a custom period, as YYYY-MM-DD.
     * @example overviewPage.configureOverview({ range: 'custom', from: '2025-11-01', to: '2025-11-30' });
     */
    configureOverview({ clickOutside, account, range, from, to }: OverviewControls) {
        if (clickOutside) {
            cy.get(selectors.netWorth).click();
            cy.get(selectors.calendar).should('not.exist');
        }
        if (account !== undefined) {
            const name = new RegExp(`^${Cypress._.escapeRegExp(account)}$`);

            cy.contains(selectors.accFilter, name).click();
            cy.contains(selectors.accFilter, name).should('have.attr', 'aria-pressed', 'true');
        }
        if (range !== undefined) {
            cy.get(selectors.range(range)).click();
            cy.get(selectors.range(range)).should('have.attr', 'aria-pressed', 'true');
        }
        if (from !== undefined) modalPage.chooseDate('dashFrom', from);
        if (to !== undefined) modalPage.chooseDate('dashTo', to);
    }

    /**
     * Checks any combination of totals, account names, category names, or empty messages.
     * @param expected - Only what is given is checked.
     * @param expected.netWorth - All accounts together.
     * @param expected.cashFlow - Received less spent in the period.
     * @param expected.accounts - Names, or names with the balance shown beside them.
     * @param expected.categories - Names, or names with the amount shown beside them.
     * @param expected.leftText - Text on the left page.
     * @param expected.rightText - Text on the right page.
     * @example overviewPage.checkSummary({ netWorth: '₹300.00', categories: [{ name: 'Food', amount: '₹300.00' }] });
     */
    checkSummary({ netWorth, cashFlow, accounts, categories, leftText, rightText }: OverviewExpectations) {
        if (netWorth !== undefined) cy.get(selectors.netWorth).find(selectors.figure).should('have.text', netWorth);
        if (cashFlow !== undefined) cy.get(selectors.cashFlow).find(selectors.figure).should('have.text', cashFlow);
        accounts?.forEach((item) => this.checkLine(selectors.accounts, item));
        categories?.forEach((item) => this.checkLine(selectors.categories, item));
        if (leftText !== undefined) cy.get(selectors.leftPane).should('contain.text', leftText);
        if (rightText !== undefined) cy.get(selectors.rightPane).should('contain.text', rightText);
    }

    /**
     * Checks one line of a card, and the amount that stands on it.
     * @param card - The card.
     * @param item - Name, or name and the amount on the same line.
     */
    private checkLine(card: string, item: string | { name: string; balance?: string; amount?: string }) {
        if (typeof item === 'string') {
            cy.get(card).should('contain.text', item);
            return;
        }
        cy.get(card)
            .contains(selectors.line, item.name)
            .should('contain.text', item.balance ?? item.amount);
    }
}

export default new OverviewPage();
