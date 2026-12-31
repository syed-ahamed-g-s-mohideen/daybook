import selectors from './selectors';

/** The schedule page: recurring series and upcoming events over the next 30 days. */
class SchedulePage {
    /** Opens the Schedule page. */
    open() {
        cy.visit('/#/schedule');
    }

    /** Opens the dialog to add a new event. */
    openNewEventModal() {
        cy.get(selectors.newEvent).click();
    }

    /**
     * Opens the edit dialog for a repeating series.
     * @param id - Id of the event.
     */
    editSeries(id: string) {
        cy.get(selectors.editSeries(id)).click();
    }

    /**
     * Deletes a repeating series.
     * @param id - Id of the event.
     */
    deleteSeries(id: string) {
        cy.get(selectors.delSeries(id)).click();
    }

    /**
     * Opens the edit dialog for an upcoming event entry.
     * @param id - Id of the event. Its first date is used.
     */
    editAgenda(id: string) {
        cy.get(selectors.editAgenda(id)).first().click();
    }

    /**
     * Deletes an upcoming event entry.
     * @param id - Id of the event. Its first date is used.
     */
    deleteAgenda(id: string) {
        cy.get(selectors.delAgenda(id)).first().click();
    }

    /**
     * Moves to the previous or next page of upcoming events.
     * @param dir - Direction to turn.
     */
    turnPage(dir: 'prev' | 'next') {
        cy.get(dir === 'prev' ? selectors.prevPage : selectors.nextPage).click();
    }

    /**
     * Checks row count or visible text inside the recurring series card.
     * @param expected - Number of rows and text to find. Only what is given is checked.
     */
    verifySeries({ count, text }: { count?: number; text?: string | string[] }) {
        if (count !== undefined) cy.get(selectors.seriesRow).should('have.length', count);
        if (text !== undefined) {
            const items = Array.isArray(text) ? text : [text];
            items.forEach((item) => cy.get(selectors.seriesCard).should('contain.text', item));
        }
    }

    /**
     * Checks row count, visible text, or pager state inside the upcoming events card.
     * @param expected - Number of rows, text to find, and pager state, where false means no pager.
     */
    verifyAgenda({ count, text, pager }: { count?: number; text?: string | string[]; pager?: string | false }) {
        if (count !== undefined) cy.get(selectors.agendaRow).should('have.length', count);
        if (text !== undefined) {
            const items = Array.isArray(text) ? text : [text];
            items.forEach((item) => cy.get(selectors.agendaCard).should('contain.text', item));
        }
        if (pager === false) {
            cy.get(selectors.pager).should('not.exist');
        } else if (pager !== undefined) {
            cy.get(selectors.pager).should('contain.text', pager);
        }
    }
}

export default new SchedulePage();
