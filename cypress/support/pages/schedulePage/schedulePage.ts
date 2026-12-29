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

    showFrom(date: string) {
        cy.get(selectors.from).type(date);
    }

    clearFrom() {
        cy.get(selectors.from).clear();
    }

    delete(label: string) {
        cy.get(selectors.delete(label)).click();
    }

    edit(label: string) {
        cy.get(selectors.edit(label)).click();
    }

    cancel() {
        cy.get(selectors.cancel).click();
    }

    setTitle(value: string) {
        cy.get(selectors.eventTitle).clear();
        cy.get(selectors.eventTitle).type(value);
    }

    clearTime() {
        cy.get(selectors.time).clear();
    }

    clearUntil() {
        cy.get(selectors.until).clear();
    }

    verifyDeleteLabel(label: string) {
        cy.get(selectors.delete(label)).should('be.visible');
    }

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

    verifyNothingPlanned() {
        cy.get(selectors.entry).should('not.exist');
        cy.get(selectors.empty).should('have.text', 'Nothing is planned.');
    }

    verifyError(message: string) {
        cy.get(selectors.error).should('have.text', message);
    }

    verifyTitleKept(title: string) {
        cy.get(selectors.eventTitle).should('have.value', title);
    }

    nextPage() {
        cy.get(selectors.nextPage).click();
    }

    prevPage() {
        cy.get(selectors.prevPage).click();
    }

    verifyPage(info: string, count: number) {
        cy.get(selectors.pageInfo).should('have.text', info);
        cy.get(selectors.entry).should('have.length', count);
    }
}

export default new SchedulePage();
