import selectors from './selectors';

type NewTransaction = {
    amount: string;
    account: string;
    kind?: 'expense' | 'income' | 'transfer';
    toAccount?: string;
    date?: string;
    category?: string;
    note?: string;
};

/** The Transactions page: a form and the list of one month. */
class TransactionsPage {
    open() {
        cy.visit('/#/money/transactions');
        cy.get(selectors.title).should('have.text', 'Transactions');
    }

    chooseKind(kind: string) {
        cy.get(selectors.kind).select(kind);
    }

    /**
     * Fills the form. Accounts are picked by name, once they have loaded.
     * @param values - Field values.
     */
    fillForm(values: NewTransaction) {
        if (values.kind) this.chooseKind(values.kind);
        cy.get(selectors.amount).type(values.amount);
        if (values.date) cy.get(selectors.date).type(values.date);
        cy.contains(selectors.accountOption, values.account);
        cy.get(selectors.account).select(values.account);
        if (values.toAccount) cy.get(selectors.toAccount).select(values.toAccount);
        if (values.category) cy.get(selectors.category).select(values.category);
        if (values.note) cy.get(selectors.note).type(values.note);
    }

    submit() {
        cy.get(selectors.save).click();
    }

    /**
     * Records a transaction and waits for the form to clear.
     * @param values - Field values.
     */
    add(values: NewTransaction) {
        this.fillForm(values);
        this.submit();
        cy.get(selectors.amount).should('have.value', '');
    }

    showMonth(month: string) {
        cy.get(selectors.month).type(month);
    }

    // The box shows the month in use once it is left.
    clearMonth() {
        cy.get(selectors.month).clear();
        cy.get(selectors.month).blur();
    }

    delete(name: string) {
        cy.get(selectors.delete(name)).click(); // the note, or the category when there is none
    }

    edit(name: string) {
        cy.get(selectors.edit(name)).click();
    }

    cancel() {
        cy.get(selectors.cancel).click();
    }

    setAmount(value: string) {
        cy.get(selectors.amount).clear();
        cy.get(selectors.amount).type(value);
    }

    setNote(value: string) {
        cy.get(selectors.note).clear();
        cy.get(selectors.note).type(value);
    }

    verifyMonth(month: string) {
        cy.get(selectors.month).should('have.value', month);
    }

    verifyToAccount(isShown: boolean) {
        cy.get(selectors.toAccount).should(isShown ? 'be.visible' : 'not.exist');
    }

    /**
     * Verifies the rows listed, in order.
     * @param rows - Name, date with accounts, and signed amount of each.
     */
    verifyRows(rows: { name: string; detail: string; amount: string }[]) {
        cy.get(selectors.row).should('have.length', rows.length);
        rows.forEach(({ name, detail, amount }, index) => {
            cy.get(selectors.row).eq(index).should('contain.text', `${name}${detail}`);
            cy.get(selectors.row).eq(index).find(selectors.rowAmount).should('have.text', amount);
        });
    }

    verifyNoTransactions() {
        cy.get(selectors.row).should('not.exist');
        cy.get(selectors.empty).should('have.text', 'No transactions in this month.');
    }

    verifyError(message: string) {
        cy.get(selectors.error).should('have.text', message);
    }

    /**
     * @param choices - Text of every choice in the account list, in order.
     */
    verifyAccountChoices(choices: string[]) {
        cy.get(selectors.accountOption).should(($options) => {
            expect([...$options].map((option) => option.textContent)).to.deep.equal(choices);
        });
    }

    verifyNoMissingName() {
        cy.get(selectors.row).should('have.length.above', 0).and('not.contain.text', 'undefined');
    }

    verifyAmountKept(amount: string) {
        cy.get(selectors.amount).should('have.value', amount);
    }
}

export default new TransactionsPage();
