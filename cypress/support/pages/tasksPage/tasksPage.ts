import selectors from './selectors';

type TaskExpectations = { count?: number; order?: string[]; dues?: string[]; text?: string | string[] };

/** The To-do page behind Today: filter, add, complete, edit, delete, and verify task order. */
class TasksPage {
    /** Opens the page that lists every task. */
    open() {
        cy.visit('/#/tasks');
    }

    /**
     * Shows only some of the tasks.
     * @param name - Which ones to show.
     */
    filter(name: 'all' | 'open' | 'done') {
        cy.get(selectors.filter(name)).click();
    }

    /** Opens the dialog to add a new task. */
    openModal() {
        cy.get(selectors.openModal).click();
    }

    /**
     * Marks a task done or reopens it.
     * @param id - Id of the task.
     */
    toggle(id: string) {
        cy.get(selectors.toggle(id)).click();
    }

    /**
     * Opens the edit dialog for a task.
     * @param id - Id of the task.
     */
    edit(id: string) {
        cy.get(selectors.edit(id)).click();
    }

    /**
     * Deletes a task.
     * @param id - Id of the task.
     */
    delete(id: string) {
        cy.get(selectors.del(id)).click();
    }

    /**
     * Checks task count, exact order of titles, or visible text on the page.
     * @param expected - Number of tasks, titles and due dates in order, and text to find. Only what is given is checked.
     */
    verifyTasks({ count, order, dues, text }: TaskExpectations) {
        if (count !== undefined) cy.get(selectors.row).should('have.length', count);
        if (order) {
            cy.get(selectors.row).should('have.length', order.length);
            order.forEach((title, idx) => cy.get(selectors.row).eq(idx).should('contain.text', title));
        }
        if (dues) {
            cy.get(selectors.due).should(($dues) => {
                expect($dues.toArray().map((due) => due.textContent)).to.deep.equal(dues);
            });
        }
        if (text !== undefined) {
            const items = Array.isArray(text) ? text : [text];
            items.forEach((item) => cy.get(selectors.page).should('contain.text', item));
        }
    }
}

export default new TasksPage();
