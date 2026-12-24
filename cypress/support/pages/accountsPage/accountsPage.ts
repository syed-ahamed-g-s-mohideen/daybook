import selectors from './selectors';

type NewAccount = { name: string; type?: 'cash' | 'bank' | 'card' | 'savings'; opening?: string };

/** The Accounts page: where the money is kept. */
class AccountsPage {
    /** Opens the page. */
    open() {
        cy.visit('/#/money/accounts');
        cy.get(selectors.title).should('have.text', 'Accounts');
    }

    /**
     * Fills the form. Fields left out keep what they hold.
     * @param account - Field values.
     */
    fillForm(account: NewAccount) {
        cy.get(selectors.name).type(account.name);
        if (account.type) cy.get(selectors.type).select(account.type);
        if (account.opening) {
            cy.get(selectors.opening).clear();
            cy.get(selectors.opening).type(account.opening);
        }
    }

    /** Presses "Add account". */
    submit() {
        cy.get(selectors.save).click();
    }

    /**
     * Adds an account and waits for the form to clear.
     * @param account - Field values.
     */
    add(account: NewAccount) {
        this.fillForm(account);
        this.submit();
        cy.get(selectors.name).should('have.value', '');
    }

    /**
     * Deletes an account.
     * @param name - Account name.
     */
    delete(name: string) {
        cy.get(selectors.delete(name)).click();
    }

    /**
     * Verifies how many accounts are listed.
     * @param count - Expected number.
     */
    verifyCount(count: number) {
        cy.get(selectors.row).should('have.length', count);
    }

    /**
     * Verifies the type and balance of an account.
     * @param name - Account name.
     * @param type - Name of its icon.
     * @param balance - Balance as shown.
     */
    verifyAccount(name: string, type: string, balance: string) {
        cy.contains(selectors.row, name).find(selectors.icon(type)).should('be.visible');
        cy.contains(selectors.row, name).find(selectors.balance).should('have.text', balance);
    }

    /** Verifies the message shown when there is no account. */
    verifyNoAccounts() {
        cy.get(selectors.row).should('not.exist');
        cy.get(selectors.empty).should('have.text', 'Add an account to start recording money.');
    }

    /**
     * Verifies the failure shown under the heading.
     * @param message - Expected message.
     */
    verifyError(message: string) {
        cy.get(selectors.error).should('have.text', message);
    }
}

export default new AccountsPage();
