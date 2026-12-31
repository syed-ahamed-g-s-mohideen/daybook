import selectors from './selectors';

/** Your money accounts and balances shown on the Money page. */
class AccountsPage {
    /** Opens the Money page showing account balances. */
    open() {
        cy.visit('/#/money');
    }

    /** Opens the page of Money where accounts are added and changed. */
    openList() {
        cy.visit('/#/money/accounts');
    }

    /**
     * Fills the account form. A field that is left out keeps what it holds.
     * @param account - Field values.
     */
    fill({ name, type, opening }: { name?: string; type?: string; opening?: string }) {
        if (name) cy.get(selectors.name).type(`{selectall}${name}`);
        if (type) cy.get(selectors.type).select(type);
        if (opening) cy.get(selectors.opening).type(`{selectall}${opening}`);
    }

    save() {
        cy.get(selectors.save).click();
    }

    /**
     * Adds an account and waits for the form to empty.
     * @param account - Field values.
     */
    add(account: { name: string; type?: string; opening?: string }) {
        this.fill(account);
        this.save();
        cy.get(selectors.name).should('have.value', '');
    }

    cancel() {
        cy.get(selectors.cancel).click();
    }

    /**
     * Opens or deletes an account of the list.
     * @param action - What to press.
     * @param name - Name of the account.
     */
    press(action: 'Edit' | 'Delete', name: string) {
        cy.get(selectors.action(action, name)).click();
    }

    /**
     * Presses a button of the list with the space bar.
     * @param action - What to press.
     * @param name - Name of the account.
     */
    pressByKeyboard(action: 'Edit' | 'Delete', name: string) {
        cy.get(selectors.action(action, name)).focus();
        cy.press(Cypress.Keyboard.Keys.SPACE);
    }

    verifyHasFocus(action: 'Edit' | 'Delete', name: string) {
        cy.get(selectors.action(action, name)).should('have.focus');
    }

    verifyListed(name: string, type: string, balance: string) {
        cy.contains(selectors.row, name).should('contain.text', type);
        cy.contains(selectors.row, name).find(selectors.balance).should('have.text', balance);
    }

    verifyList({ count, total }: { count: number; total: string }) {
        cy.get(selectors.row).should('have.length', count);
        cy.get(selectors.total).should('have.text', total);
    }

    verifyListText(text: string) {
        cy.get(selectors.card).should('contain.text', text);
    }

    verifyFormHasFocus(name: string) {
        cy.get(selectors.name).should('have.focus').and('have.value', name);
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
