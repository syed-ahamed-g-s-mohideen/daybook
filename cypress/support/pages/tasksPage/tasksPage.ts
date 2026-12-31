import selectors from './selectors';

/** Tasks on the Today page: add, complete, edit, delete, and verify task order. */
class TasksPage {
    /** Opens the Today page where due tasks appear. */
    open() {
        cy.visit('/#/');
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
     * Checks task count, exact order of titles, or visible text in the tasks card.
     * @param expected - Number of tasks, titles in order, and text to find. Only what is given is checked.
     */
    verifyTasks({ count, order, text }: { count?: number; order?: string[]; text?: string | string[] }) {
        if (count !== undefined) cy.get(selectors.row).should('have.length', count);
        if (order) {
            cy.get(selectors.row).should('have.length', order.length);
            order.forEach((title, idx) => cy.get(selectors.row).eq(idx).should('contain.text', title));
        }
        if (text !== undefined) {
            const items = Array.isArray(text) ? text : [text];
            items.forEach((item) => cy.get(selectors.card).should('contain.text', item));
        }
    }
}

export default new TasksPage();
