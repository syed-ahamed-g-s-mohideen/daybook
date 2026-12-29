import selectors from './selectors';

/** The Today page: what needs attention now. */
class TodayPage {
    open() {
        cy.visit('/#/');
        cy.get(selectors.title).should('have.text', 'Today');
    }

    loadSample() {
        cy.get(selectors.loadSample).click();
    }

    loadSampleTwice() {
        cy.get(selectors.loadSample).dblclick();
    }

    markPaidTwice(name: string) {
        cy.contains(selectors.paymentRow, name).find(selectors.markPaid).dblclick();
    }

    completeTask(title: string) {
        cy.contains(selectors.taskRow, title).find(selectors.checkbox).click();
    }

    markPaid(name: string) {
        cy.contains(selectors.paymentRow, name).find(selectors.markPaid).click();
    }

    markOverduePaid(name: string) {
        cy.contains(selectors.overdueRow, name).find(selectors.markPaid).click();
    }

    verifyWelcome(isShown: boolean) {
        cy.get(selectors.welcome).should(isShown ? 'be.visible' : 'not.exist');
    }

    verifyTotals(spent: string, income: string) {
        cy.get(selectors.spent).should('have.text', spent);
        cy.get(selectors.income).should('have.text', income);
    }

    /**
     * Verifies the due tasks, in order, and that no other is listed.
     * @param rows - Title and due date of each.
     */
    verifyTasks(rows: string[]) {
        cy.get(selectors.taskRow).should('have.length', rows.length);
        rows.forEach((row, index) => cy.get(selectors.taskRow).eq(index).should('have.text', row));
    }

    /**
     * Verifies today's events, in order.
     * @param rows - Time and title of each, as shown together.
     */
    verifyEvents(rows: string[]) {
        cy.get(selectors.eventRow).should('have.length', rows.length);
        rows.forEach((row, index) => cy.get(selectors.eventRow).eq(index).should('have.text', row));
    }

    /**
     * Verifies the coming payments, in order, and that no other is listed.
     * @param rows - Name, due date, amount and button text of each, as shown together.
     */
    verifyPayments(rows: string[]) {
        cy.get(selectors.paymentRow).should('have.length', rows.length);
        rows.forEach((row, index) => cy.get(selectors.paymentRow).eq(index).should('have.text', row));
    }

    verifyNoPayments() {
        cy.get(selectors.paymentRow).should('not.exist');
        cy.get(selectors.payments).should('contain.text', 'No payment is due.');
    }

    /**
     * Verifies the overdue payments, in order, and that no other is listed.
     * @param rows - Name, due date, amount and button text of each, as shown together.
     */
    verifyOverduePayments(rows: string[]) {
        cy.get(selectors.overdueRow).should('have.length', rows.length);
        rows.forEach((row, index) => cy.get(selectors.overdueRow).eq(index).should('have.text', row));
    }

    verifyNoOverduePayments() {
        cy.get(selectors.overduePayments).should('not.exist');
    }

    /** Verifies the messages of all three lists when they hold nothing. */
    verifyNothingDue() {
        cy.get(selectors.tasks).should('contain.text', 'No task is due.');
        cy.get(selectors.events).should('contain.text', 'Nothing is planned.');
        cy.get(selectors.payments).should('contain.text', 'No payment is due.');
    }

    verifyError(message: string) {
        cy.get(selectors.error).should('have.text', message);
    }

    verifyNoError() {
        cy.get(selectors.error).should('not.exist');
    }

    verifyNoSections() {
        cy.get(selectors.tasks).should('not.exist');
        cy.get(selectors.spent).should('not.exist');
    }
}

export default new TodayPage();
