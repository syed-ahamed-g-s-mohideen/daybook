import selectors from './selectors';

/** The Today page: what needs attention now. */
class TodayPage {
    /** Opens the page. */
    open() {
        cy.visit('/#/');
        cy.get(selectors.title).should('have.text', 'Today');
    }

    /** Fills the empty workspace with sample data. */
    loadSample() {
        cy.get(selectors.loadSample).click();
    }

    /**
     * Ticks a due task.
     * @param title - Task title.
     */
    completeTask(title: string) {
        cy.contains(selectors.taskRow, title).find(selectors.checkbox).click();
    }

    /**
     * Marks a coming payment as paid.
     * @param name - Payment name.
     */
    markPaid(name: string) {
        cy.contains(selectors.paymentRow, name).contains(selectors.button, 'Mark paid').click();
    }

    /**
     * Verifies whether the welcome box is shown.
     * @param isShown - Whether it must be there.
     */
    verifyWelcome(isShown: boolean) {
        cy.get(selectors.welcome).should(isShown ? 'be.visible' : 'not.exist');
    }

    /**
     * Verifies the two totals of the month.
     * @param spent - Expected amount spent, as shown.
     * @param income - Expected amount received, as shown.
     */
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

    /** Verifies that no payment is waiting. */
    verifyNoPayments() {
        cy.get(selectors.paymentRow).should('not.exist');
        cy.get(selectors.payments).should('contain.text', 'No payment is due.');
    }

    /** Verifies the messages of all three lists when they hold nothing. */
    verifyNothingDue() {
        cy.get(selectors.tasks).should('contain.text', 'No task is due.');
        cy.get(selectors.events).should('contain.text', 'Nothing is planned.');
        cy.get(selectors.payments).should('contain.text', 'No payment is due.');
    }

    /**
     * Verifies the failure shown under the heading.
     * @param message - Expected message.
     */
    verifyError(message: string) {
        cy.get(selectors.error).should('have.text', message);
    }

    /** Verifies that no section of the day is shown. */
    verifyNoSections() {
        cy.get(selectors.tasks).should('not.exist');
        cy.get(selectors.spent).should('not.exist');
    }
}

export default new TodayPage();
