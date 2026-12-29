import selectors from './selectors';

type NewPayment = {
    name: string;
    amount: string;
    account: string;
    kind?: 'expense' | 'income';
    category?: string;
    every?: 'weekly' | 'monthly' | 'yearly';
    start?: string;
    end?: string;
};

/** The Recurring page: payments that come round again. */
class RecurringPage {
    open() {
        cy.visit('/#/money/recurring');
        cy.get(selectors.title).should('have.text', 'Recurring');
    }

    /**
     * Fills the form. The account is picked by name, once it has loaded.
     * @param values - Field values.
     */
    fillForm(values: NewPayment) {
        cy.get(selectors.name).type(values.name);
        if (values.kind) cy.get(selectors.kind).select(values.kind);
        cy.get(selectors.amount).type(values.amount);
        cy.contains(selectors.accountOption, values.account);
        cy.get(selectors.account).select(values.account);
        if (values.category) cy.get(selectors.category).select(values.category);
        if (values.every) cy.get(selectors.every).select(values.every);
        if (values.start) cy.get(selectors.start).type(values.start);
        if (values.end) cy.get(selectors.end).type(values.end);
    }

    submit() {
        cy.get(selectors.save).click();
    }

    /**
     * Adds a payment and waits for the form to clear.
     * @param values - Field values.
     */
    add(values: NewPayment) {
        this.fillForm(values);
        this.submit();
        cy.get(selectors.name).should('have.value', '');
    }

    stop(name: string) {
        cy.contains(selectors.row, name).find(selectors.stop).click();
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

    setAmount(value: string) {
        cy.get(selectors.amount).clear();
        cy.get(selectors.amount).type(value);
    }

    clearEnd() {
        cy.get(selectors.end).clear();
    }

    verifyPayment(name: string, schedule: string, amount: string) {
        cy.contains(selectors.row, name).should('contain.text', `${name}${schedule}${amount}`); // schedule such as "monthly from 2026-01-05"
    }

    /**
     * Verifies whether a payment can still be stopped.
     * @param name - Payment name.
     * @param canStop - Whether the button must be there.
     */
    verifyStoppable(name: string, canStop: boolean) {
        cy.contains(selectors.row, name)
            .find(selectors.stop)
            .should(canStop ? 'be.visible' : 'not.exist');
    }

    verifyNoPayment(name: string) {
        cy.get(selectors.row).should('not.contain.text', name);
    }

    verifyNoPayments() {
        cy.get(selectors.row).should('not.exist');
        cy.get(selectors.empty).should('have.text', 'No recurring payments yet.');
    }

    /**
     * @param choices - Text of every choice in the account list, in order.
     */
    verifyAccountChoices(choices: string[]) {
        cy.get(selectors.accountOption).should(($options) => {
            expect([...$options].map((option) => option.textContent)).to.deep.equal(choices);
        });
    }

    verifyError(message: string) {
        cy.get(selectors.error).should('have.text', message);
    }
}

export default new RecurringPage();
