import selectors from './selectors';

type NewAccount = { name: string; type?: 'cash' | 'bank' | 'card' | 'savings'; opening?: string };

/** The Accounts page: where the money is kept. */
class AccountsPage {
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

    delete(name: string) {
        cy.get(selectors.delete(name)).click();
    }

    edit(name: string) {
        cy.get(selectors.edit(name)).click();
    }

    cancel() {
        cy.get(selectors.cancel).click();
    }

    setName(value: string) {
        cy.get(selectors.name).clear();
        cy.get(selectors.name).type(value);
    }

    setOpening(value: string) {
        cy.get(selectors.opening).clear();
        cy.get(selectors.opening).type(value);
    }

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

    verifyNoAccounts() {
        cy.get(selectors.row).should('not.exist');
        cy.get(selectors.empty).should('have.text', 'Add an account to start recording money.');
    }

    verifyError(message: string) {
        cy.get(selectors.error).should('have.text', message);
    }

    verifyDeleteFocused(name: string) {
        cy.get(selectors.delete(name)).should('be.focused');
    }

    verifyTitleFocused() {
        cy.get(selectors.title).should('be.focused');
    }
}

export default new AccountsPage();
