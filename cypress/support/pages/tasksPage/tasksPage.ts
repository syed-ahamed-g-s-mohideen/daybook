import modalPage from '../modalPage/modalPage';
import type { EntryOptions, TaskForm } from '../../../../tests/forms';
import selectors from './selectors';

type TaskActions = {
    filter?: 'all' | 'open' | 'done';
    tick?: string[];
    untick?: string[];
    remove?: string[];
    isSaved?: boolean;
};
type TaskExpectations = { count?: number; order?: string[]; dues?: string[]; text?: string | string[] };

type RowExpectations = { done?: boolean; priority?: 'High' | 'Normal' | 'Low'; due?: string | null };

/**
 * Page object of the To-do page.
 */
class TasksPage {
    /**
     * Adds a task, from the To-do page or from Today.
     * @param config - The task, as ModalPage.configureTask takes it.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example tasksPage.addTask({ title: 'Pack' });
     */
    addTask(config: TaskForm, { submit = {} }: EntryOptions = {}) {
        cy.get(selectors.openModal).click();
        modalPage.configureTask(config);
        if (submit) modalPage.submit(submit);
    }

    /**
     * Opens a task and changes it.
     * @param title - Title of the task.
     * @param config - What to change.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example tasksPage.editTask('Pack', { priority: 'high' });
     */
    editTask(title: string, config: TaskForm, { submit = {} }: EntryOptions = {}) {
        cy.get(selectors.edit(title)).click();
        modalPage.checkDialog({ heading: 'Edit Task' });
        modalPage.checkTaskForm({ title });
        modalPage.configureTask(config);
        if (submit) modalPage.submit(submit);
    }

    /**
     * Narrows the lists, and ticks, reopens and deletes tasks.
     * @param actions - What to do, in this order.
     * @param actions.filter - Tasks to show.
     * @param actions.tick - Titles of tasks to mark as done.
     * @param actions.untick - Titles of tasks to reopen.
     * @param actions.remove - Titles of tasks to delete.
     * @param actions.isSaved - False to press without waiting for the result, for a change that is held or refused.
     * @example tasksPage.configureTasks({ filter: 'done' });
     */
    configureTasks({ filter, tick = [], untick = [], remove = [], isSaved = true }: TaskActions) {
        if (filter !== undefined) cy.get(selectors.filter(filter)).click();
        for (const title of tick) this.setDone(title, { isDone: true, isSaved });
        for (const title of untick) this.setDone(title, { isDone: false, isSaved });
        for (const title of remove) {
            cy.get(selectors.del(title)).click();
            if (isSaved) cy.get(selectors.del(title)).should('not.exist');
        }
    }

    /**
     * Checks task count, exact order of titles, or visible text on the page.
     * @param expected - Only what is given is checked.
     * @param expected.count - Number of tasks.
     * @param expected.order - Titles from the top down.
     * @param expected.dues - Due lines from the top down.
     * @param expected.text - Text to find on the page.
     * @example tasksPage.checkTasks({ order: ['Open high', 'Done item'] });
     */
    checkTasks({ count, order, dues, text }: TaskExpectations) {
        if (count !== undefined) cy.get(selectors.row).should('have.length', count);
        if (order) {
            cy.get(selectors.row).should('have.length', order.length);
            order.forEach((title, idx) =>
                cy.get(selectors.row).eq(idx).find(selectors.title).should('have.text', title),
            );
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

    /**
     * Checks one task.
     * @param title - Text of the task.
     * @param expected - Only what is given is checked.
     * @param expected.done - Whether it is ticked.
     * @param expected.priority - Name of its priority.
     * @param expected.due - Due line, or null for none.
     * @example tasksPage.checkTask('Call dentist', { priority: 'Normal', due: null });
     */
    checkTask(title: string, { done, priority, due }: RowExpectations) {
        this.row(title).find(selectors.title).should('have.text', title);
        if (done !== undefined) {
            this.row(title)
                .find(selectors.checkbox)
                .should(done ? 'be.checked' : 'not.be.checked');
        }
        if (priority !== undefined) this.row(title).find(selectors.priority).should('have.text', priority);
        switch (due) {
            case undefined:
                break;
            case null:
                this.row(title).find(selectors.due).should('not.exist');
                break;
            default:
                this.row(title).find(selectors.due).should('have.text', due);
        }
    }

    /**
     * Finds the row of one task by its buttons.
     * @param title - Text of the task.
     * @returns The row.
     */
    private row(title: string) {
        return cy.get(selectors.edit(title)).parents(selectors.row);
    }

    /**
     * Ticks or reopens a task and waits for its box to follow.
     * @param title - Title of the task.
     * @param change - What to do.
     * @param change.isDone - Whether it should be done afterwards.
     * @param change.isSaved - False to press without waiting for the box.
     */
    private setDone(title: string, { isDone, isSaved }: { isDone: boolean; isSaved: boolean }) {
        this.row(title)
            .find(selectors.checkbox)
            .should(isDone ? 'not.be.checked' : 'be.checked')
            .and('be.enabled')
            .click();
        if (isSaved) this.checkTask(title, { done: isDone });
    }
}

export default new TasksPage();
