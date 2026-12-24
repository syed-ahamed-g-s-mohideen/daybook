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
    /** Opens the page. */
    open() {
        cy.visit('/#/money/transactions');
        cy.get(selectors.title).should('have.text', 'Transactions');
    }

    /**
     * Chooses expense, income or transfer.
     * @param kind - Type of transaction.
     */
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

    /** Presses "Add transaction". */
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

    /**
     * Shows another month.
     * @param month - Month as YYYY-MM.
     */
    showMonth(month: string) {
        cy.get(selectors.month).type(month);
    }

    /** Empties the month picker. */
    clearMonth() {
        cy.get(selectors.month).clear();
    }

    /**
     * Deletes a transaction.
     * @param name - Its note, or its category when it has none.
     */
    delete(name: string) {
        cy.get(selectors.delete(name)).click();
    }

    /**
     * Verifies the chosen month.
     * @param month - Month as YYYY-MM.
     */
    verifyMonth(month: string) {
        cy.get(selectors.month).should('have.value', month);
    }

    /**
     * Verifies whether the form asks for a second account.
     * @param isShown - Whether the list must be there.
     */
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

    /** Verifies the message of a month with nothing in it. */
    verifyNoTransactions() {
        cy.get(selectors.row).should('not.exist');
        cy.get(selectors.empty).should('have.text', 'No transactions in this month.');
    }

    /**
     * Verifies the failure shown under the heading.
     * @param message - Expected message.
     */
    verifyError(message: string) {
        cy.get(selectors.error).should('have.text', message);
    }

    /**
     * Verifies that the form still holds the amount that was typed.
     * @param amount - Expected text.
     */
    verifyAmountKept(amount: string) {
        cy.get(selectors.amount).should('have.value', amount);
    }
}

export default new TransactionsPage();
