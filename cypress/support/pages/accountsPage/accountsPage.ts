import selectors from './selectors';

/** Your money accounts and balances shown on the Money page. */
class AccountsPage {
    /** Opens the Money page showing account balances. */
    open() {
        cy.visit('/#/money');
    }

    /** Opens the new transaction dialog where accounts can also be added. */
    openNewTxModal() {
        cy.get(selectors.newTx).click();
    }

    /**
     * Checks how many accounts are shown and any names or balances inside them.
     * @param expected - Number of accounts, and names or balances to find. Only what is given is checked.
     */
    verifyAccounts({ count, text }: { count?: number; text?: string | string[] }) {
        if (count !== undefined) cy.get(selectors.tile).should('have.length', count);
        if (text !== undefined) {
            const items = Array.isArray(text) ? text : [text];
            items.forEach((item) => cy.get(selectors.grid).should('contain.text', item));
        }
    }
}

export default new AccountsPage();
