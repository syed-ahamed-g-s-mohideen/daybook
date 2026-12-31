import type { EntryOptions, TaskForm } from '../../../forms';
import { BASE_URL } from '../../utils/browser';
import { click, contentsOf, verifyCount, verifyRow, verifyShows, visible, waitGone } from '../../utils/element';
import { BookShell } from '../bookShell/bookShell';
import selectors from './selectors';

type TaskActions = { tick?: string[]; untick?: string[]; remove?: string[] };

type RowExpectations = { done?: boolean; priority?: 'High' | 'Normal' | 'Low'; due?: string | null };

/**
 * The To-do page, and the task rows that Today shows: add, complete, edit, delete and verify.
 */
export class TasksPage extends BookShell {
    /**
     * Opens the page that lists every task.
     */
    async open() {
        await this.driver.get(`${BASE_URL}/#/tasks`);
        await visible(this.driver, selectors.openTasks);
    }

    /**
     * Adds a task, from the To-do page or from Today.
     * @param config - The task, as ModalPage.configureTask takes it.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await tasks.addTask({ title: 'Water the plants', priority: 'low' });
     */
    async addTask(config: TaskForm, { submit = {} }: EntryOptions = {}) {
        await click(this.driver, selectors.openModal);
        await this.modal.configureTask(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Opens a task and changes it.
     * @param title - Its text now.
     * @param config - The fields to change; the others stay.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await tasks.editTask('Water the plants', { priority: 'high' });
     */
    async editTask(title: string, config: TaskForm, { submit = {} }: EntryOptions = {}) {
        await click(this.driver, selectors.button('Edit', title));
        await this.modal.checkDialog({ heading: 'Edit Task' });
        await this.modal.checkTaskForm({ title });
        await this.modal.configureTask(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Ticks, reopens and deletes tasks. A box changes only after the server has saved and the list has loaded again,
     * so each change is waited for.
     * @param actions - What to do, in this order.
     * @param actions.tick - Titles of open tasks to mark as done.
     * @param actions.untick - Titles of done tasks to reopen.
     * @param actions.remove - Titles of tasks to delete.
     * @example await tasks.configureTasks({ tick: ['Water the plants'] });
     */
    async configureTasks({ tick = [], untick = [], remove = [] }: TaskActions) {
        for (const title of tick) await this.setDone(title, true);
        for (const title of untick) await this.setDone(title, false);
        for (const title of remove) {
            await click(this.driver, selectors.button('Delete', title));
            await waitGone(this.driver, selectors.button('Delete', title));
        }
    }

    /**
     * Checks which tasks are listed, and in which order.
     * @param expected - Only what is given is checked.
     * @param expected.count - Number of tasks.
     * @param expected.order - Titles from the top down.
     * @example await tasks.checkTasks({ count: 1, order: ['Water the plants'] });
     */
    async checkTasks({ count, order }: { count?: number; order?: string[] }) {
        if (count !== undefined) await verifyCount(this.driver, selectors.row, count);
        if (order) await verifyShows(this.driver, () => contentsOf(this.driver, selectors.titles), order);
    }

    /**
     * Ticks a task, or takes the tick off, and waits for the box to follow.
     * @param title - Text of the task.
     * @param isDone - What the box should become.
     */
    private async setDone(title: string, isDone: boolean) {
        await this.checkTask(title, { done: !isDone });
        await click(this.driver, selectors.checkbox(title));
        await this.checkTask(title, { done: isDone });
    }

    /**
     * Checks one task.
     * @param title - Text of the task.
     * @param expected - Only what is given is checked.
     * @param expected.done - Whether it is ticked.
     * @param expected.priority - Name of its priority.
     * @param expected.due - Its due line, such as "Due 2026-06-20", or null when it has no date.
     * @example await tasks.checkTask('Water the plants', { priority: 'Low' });
     */
    async checkTask(title: string, { done, priority, due }: RowExpectations) {
        await verifyRow(this.driver, selectors.row, `Edit ${title}`, selectors.parts, { title, priority, due });
        if (done !== undefined) {
            /**
             * Reads whether the task is done.
             * @returns True when its box is ticked.
             */
            const read = async () => (await visible(this.driver, selectors.checkbox(title))).isSelected();

            await verifyShows(this.driver, read, done);
        }
    }
}
