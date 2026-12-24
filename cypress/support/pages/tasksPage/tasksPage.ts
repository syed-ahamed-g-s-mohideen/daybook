import selectors from './selectors';

type NewTask = { title: string; due?: string; priority?: string };

/** The To-do page. */
class TasksPage {
    /** Opens the page. */
    open() {
        cy.visit('/#/tasks');
        cy.get(selectors.title).should('have.text', 'To-do');
    }

    /**
     * Fills the form. Fields left out keep what they hold.
     * @param task - Field values.
     */
    fillForm(task: NewTask) {
        cy.get(selectors.taskTitle).type(task.title);
        if (task.due) cy.get(selectors.due).type(task.due);
        if (task.priority) cy.get(selectors.priority).select(task.priority);
    }

    /** Presses "Add task". */
    submit() {
        cy.get(selectors.save).click();
    }

    /**
     * Adds a task and waits for the form to clear.
     * @param task - Field values.
     */
    add(task: NewTask) {
        this.fillForm(task);
        this.submit();
        cy.get(selectors.taskTitle).should('have.value', '');
    }

    /**
     * Ticks or unticks a task.
     * @param title - Task title.
     */
    toggle(title: string) {
        cy.contains(selectors.row, title).find(selectors.checkbox).click();
    }

    /**
     * Deletes a task.
     * @param title - Task title.
     */
    delete(title: string) {
        cy.get(selectors.delete(title)).click();
    }

    /**
     * Shows only the tasks a filter lets through.
     * @param filter - "All", "Open" or "Done".
     */
    filterBy(filter: string) {
        cy.contains(selectors.filter, filter).click();
        cy.contains(selectors.filter, filter).should('have.attr', 'aria-pressed', 'true');
    }

    /**
     * Verifies the tasks listed, in order.
     * @param titles - Expected titles.
     */
    verifyTasks(titles: string[]) {
        cy.get(selectors.row).should('have.length', titles.length);
        titles.forEach((title, index) => cy.get(selectors.row).eq(index).should('contain.text', title));
    }

    /**
     * Verifies the due date and priority shown for a task.
     * @param title - Task title.
     * @param details - Expected due date (if any) followed by the priority.
     */
    verifyDetails(title: string, details: string) {
        cy.contains(selectors.row, title).should('have.text', `${title}${details}`);
    }

    /**
     * Verifies whether a task is ticked and struck through.
     * @param title - Task title.
     * @param isDone - Whether it must be.
     */
    verifyDone(title: string, isDone: boolean) {
        cy.contains(selectors.row, title)
            .find(selectors.checkbox)
            .should(isDone ? 'be.checked' : 'not.be.checked');
        cy.contains(selectors.row, title)
            .contains(selectors.rowTitle, title)
            .should(isDone ? 'have.class' : 'not.have.class', 'line-through');
    }

    /** Verifies the message of an empty list. */
    verifyNoTasks() {
        cy.get(selectors.row).should('not.exist');
        cy.get(selectors.empty).should('have.text', 'No tasks to show.');
    }

    /**
     * Verifies the failure shown under the heading.
     * @param message - Expected message.
     */
    verifyError(message: string) {
        cy.get(selectors.error).should('have.text', message);
    }

    /** Verifies that no failure is shown. */
    verifyNoError() {
        cy.get(selectors.error).should('not.exist');
    }

    /**
     * Verifies that the form still holds the title that was typed.
     * @param title - Expected title.
     */
    verifyTitleKept(title: string) {
        cy.get(selectors.taskTitle).should('have.value', title);
    }
}

export default new TasksPage();
