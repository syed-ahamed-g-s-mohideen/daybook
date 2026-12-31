import selectors from './selectors';

export type OverviewExpectations = {
    netWorth?: string;
    cashFlow?: string;
    accounts?: string[];
    categories?: string[];
    leftText?: string;
    rightText?: string;
};

/** The money overview page: balances, cash flow, spending categories, and date filters. */
class OverviewPage {
    /** Opens the money overview page. */
    open() {
        cy.visit('/#/dashboard');
    }

    /**
     * Filters the overview to one account id, or "all" for every account.
     * @param id - Id of the account, or "all".
     */
    filterAccount(id: string) {
        cy.get(id === 'all' ? selectors.accAll : selectors.accFilter(id)).click();
    }

    /**
     * Chooses the time period shown in the spending charts.
     * @param range - Period to show.
     */
    selectRange(range: 'month' | '3m' | 'year' | 'all' | 'custom') {
        cy.get(selectors.range(range)).click();
    }

    /**
     * Opens or closes the custom start or end date calendar.
     * @param key - Start or end of the custom period.
     */
    toggleDatePicker(key: 'dashFrom' | 'dashTo') {
        cy.get(selectors.dateBtn(key)).click();
    }

    /** Clicks outside the date picker to close it. */
    clickOutsideFilters() {
        cy.get(selectors.netWorth).click();
    }

    /** Opens the dialog to add a recurring payment from the overview page. */
    openNewBillModal() {
        cy.get(selectors.newBill).click();
    }

    /**
     * Checks any combination of totals, account names, category names, or empty messages.
     * @param expected - Totals, names and messages to find. Only what is given is checked.
     */
    verifySummary({ netWorth, cashFlow, accounts, categories, leftText, rightText }: OverviewExpectations) {
        if (netWorth !== undefined) cy.get(selectors.netWorth).should('contain.text', netWorth);
        if (cashFlow !== undefined) cy.get(selectors.cashFlow).should('contain.text', cashFlow);
        if (accounts) {
            accounts.forEach((item) => cy.get(selectors.accounts).should('contain.text', item));
        }
        if (categories) {
            categories.forEach((item) => cy.get(selectors.categories).should('contain.text', item));
        }
        if (leftText !== undefined) cy.get(selectors.leftPane).should('contain.text', leftText);
        if (rightText !== undefined) cy.get(selectors.rightPane).should('contain.text', rightText);
    }
}

export default new OverviewPage();
