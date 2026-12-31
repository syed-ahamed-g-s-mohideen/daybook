import selectors from './selectors';

type SectionExpectations = {
    count?: number;
    paidCount?: number;
    text?: string | string[];
};

/** The first page: today's totals, bills, tasks, and events. */
class TodayPage {
    /** Opens the Today page. */
    open() {
        cy.visit('/#/');
    }

    /** Loads the built-in sample journal from the empty-state banner. */
    loadSample() {
        cy.get(selectors.loadSample).click();
    }

    /**
     * Opens the add dialog for a bill, task, transaction, or event directly from Today.
     * @param kind - What to add.
     */
    openModal(kind: 'bill' | 'task' | 'tx' | 'event') {
        const map = {
            bill: selectors.openBillModal,
            task: selectors.openTaskModal,
            tx: selectors.openTxModal,
            event: selectors.openEvModal,
        };
        cy.get(map[kind]).click();
    }

    /** Turns to the page that lists every task. */
    seeAllTasks() {
        cy.get(selectors.seeAllTasks).click();
    }

    /**
     * Opens the edit dialog for one event listed under Today's schedule.
     * @param id - Id of the event.
     */
    editEvent(id: string) {
        cy.get(selectors.editEv(id)).click();
    }

    /**
     * Deletes one event listed under Today's schedule.
     * @param id - Id of the event.
     */
    deleteEvent(id: string) {
        cy.get(selectors.delEv(id)).click();
    }

    /**
     * Checks whether the welcome banner for an empty journal is shown.
     * @param visible - Whether the banner should be there.
     */
    verifyEmptyBanner(visible: boolean) {
        cy.get(selectors.emptyBanner).should(visible ? 'be.visible' : 'not.exist');
    }

    /**
     * Checks the monthly spent and received totals and optional helper notes.
     * @param expected - Totals and the notes under them. Only what is given is checked.
     */
    verifyKpis({
        spent,
        received,
        spentNote,
        receivedNote,
    }: {
        spent?: string;
        received?: string;
        spentNote?: string;
        receivedNote?: string;
    }) {
        if (spent !== undefined) cy.get(selectors.kpiSpent).should('contain.text', spent);
        if (spentNote !== undefined) cy.get(selectors.kpiSpent).should('contain.text', spentNote);
        if (received !== undefined) cy.get(selectors.kpiReceived).should('contain.text', received);
        if (receivedNote !== undefined) cy.get(selectors.kpiReceived).should('contain.text', receivedNote);
    }

    /**
     * Checks row counts, paid stamps, or visible text in the bills, tasks, or schedule card.
     * @param section - Card to check.
     * @param expected - Number of rows and paid stamps, and text to find. Only what is given is checked.
     */
    verifySection(section: 'bills' | 'tasks' | 'schedule', { count, paidCount, text }: SectionExpectations) {
        const cardMap = {
            bills: selectors.billsCard,
            tasks: selectors.tasksCard,
            schedule: selectors.schedCard,
        };
        const rowMap = {
            bills: selectors.billRow,
            tasks: selectors.taskRow,
            schedule: selectors.eventRow,
        };
        if (count !== undefined) cy.get(rowMap[section]).should('have.length', count);
        if (paidCount !== undefined) cy.get(selectors.stampPaid).should('have.length', paidCount);
        if (text !== undefined) {
            const items = Array.isArray(text) ? text : [text];
            items.forEach((item) => cy.get(cardMap[section]).should('contain.text', item));
        }
    }
}

export default new TodayPage();
