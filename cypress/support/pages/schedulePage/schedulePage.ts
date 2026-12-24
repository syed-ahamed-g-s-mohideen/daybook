import selectors from './selectors';

type NewEvent = { title: string; date?: string; time?: string; repeat?: string; until?: string };

/** The Schedule page: the coming 30 days and a form to add to them. */
class SchedulePage {
    /** Opens the page and waits for the list, so a later start date is not overtaken by the first one. */
    open() {
        cy.intercept({ method: 'GET', pathname: '/api/agenda' }).as('agenda');
        cy.visit('/#/schedule');
        cy.get(selectors.title).should('have.text', 'Schedule');
        cy.wait('@agenda');
    }

    /**
     * Fills the form. Fields left out keep what they hold.
     * @param event - Field values.
     */
    fillForm(event: NewEvent) {
        cy.get(selectors.eventTitle).type(event.title);
        if (event.date) cy.get(selectors.date).type(event.date);
        if (event.time) cy.get(selectors.time).type(event.time);
        if (event.repeat) cy.get(selectors.repeat).select(event.repeat);
        if (event.until) cy.get(selectors.until).type(event.until);
    }

    /** Presses "Add event". */
    submit() {
        cy.get(selectors.save).click();
    }

    /**
     * Adds an event and waits for the form to clear.
     * @param event - Field values.
     */
    add(event: NewEvent) {
        this.fillForm(event);
        this.submit();
        cy.get(selectors.eventTitle).should('have.value', '');
    }

    /**
     * Moves the start of the list.
     * @param date - First date to show.
     */
    showFrom(date: string) {
        cy.get(selectors.from).type(date);
    }

    /** Empties the start date of the list. */
    clearFrom() {
        cy.get(selectors.from).clear();
    }

    /**
     * Deletes an event from one of its dates.
     * @param title - Event title.
     * @param date - Date of the row used.
     */
    delete(title: string, date: string) {
        cy.get(selectors.delete(`${title} on ${date}`)).click();
    }

    /**
     * Verifies the start date of the list.
     * @param date - Expected date.
     */
    verifyFrom(date: string) {
        cy.get(selectors.from).should('have.value', date);
    }

    /**
     * Verifies the rows listed, in order.
     * @param rows - Date, time, title and repeat of each, as shown together.
     */
    verifyEntries(rows: string[]) {
        cy.get(selectors.entry).should('have.length', rows.length);
        rows.forEach((row, index) => cy.get(selectors.entry).eq(index).should('have.text', row));
    }

    /** Verifies the message of an empty list. */
    verifyNothingPlanned() {
        cy.get(selectors.entry).should('not.exist');
        cy.get(selectors.empty).should('have.text', 'Nothing is planned.');
    }

    /**
     * Verifies the failure shown under the heading.
     * @param message - Expected message.
     */
    verifyError(message: string) {
        cy.get(selectors.error).should('have.text', message);
    }

    /**
     * Verifies that the form still holds the title that was typed.
     * @param title - Expected title.
     */
    verifyTitleKept(title: string) {
        cy.get(selectors.eventTitle).should('have.value', title);
    }
}

export default new SchedulePage();
