import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import type { EntryOptions, TaskForm } from '../../../forms';
import selectors from './selectors';

type TaskActions = { tick?: string[]; untick?: string[]; remove?: string[] };
type TaskExpectations = { count?: number; order?: string[]; dues?: string[]; text?: string | string[] };

type RowExpectations = { done?: boolean; priority?: 'High' | 'Normal' | 'Low'; due?: string | null };

/**
 * Page object of tasks and their rows on Today.
 */
export class TasksPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    /**
     * Binds the tasks page to a browser page.
     * @param page - Page that shows the book.
     */
    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    /**
     * Adds a task.
     * @param config - The task, as ModalPage.configureTask takes it.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await tasksPage.addTask({ title: 'Pack' });
     */
    async addTask(config: TaskForm, { submit = {} }: EntryOptions = {}) {
        await this.reveal(this.selectors.openModal);
        await this.selectors.openModal.click();
        await this.modal.configureTask(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Opens a task and changes it.
     * @param title - Title of the task.
     * @param config - What to change.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await tasksPage.editTask('Pack', { priority: 'high' });
     */
    async editTask(title: string, config: TaskForm, { submit = {} }: EntryOptions = {}) {
        await this.reveal(this.selectors.editButton(title));
        await this.selectors.editButton(title).click();
        await this.modal.checkDialog({ heading: 'Edit Task' });
        await this.modal.checkTaskForm({ title });
        await this.modal.configureTask(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Ticks, reopens and deletes tasks.
     * @param actions - What to do, in this order.
     * @param actions.tick - Titles of tasks to mark as done.
     * @param actions.untick - Titles of tasks to reopen.
     * @param actions.remove - Titles of tasks to delete.
     * @example await tasksPage.configureTasks({ tick: ['Pack'] });
     */
    async configureTasks({ tick = [], untick = [], remove = [] }: TaskActions) {
        for (const title of tick) await this.setDone(title, true);
        for (const title of untick) await this.setDone(title, false);
        for (const title of remove) {
            await this.reveal(this.selectors.deleteButton(title));
            await this.selectors.deleteButton(title).click();
            await expect(this.selectors.deleteButton(title)).toHaveCount(0);
        }
    }

    /**
     * Checks task count, exact order of titles, or visible text on the page.
     * @param expected - Only what is given is checked.
     * @param expected.count - Number of tasks.
     * @param expected.order - Titles from the top down.
     * @param expected.dues - Due lines from the top down.
     * @param expected.text - Text to find on the page.
     * @example await tasks.checkTasks({ order: ['Open high', 'Done item'] });
     */
    async checkTasks({ count, order, dues, text }: TaskExpectations) {
        if (count !== undefined) await expect(this.selectors.rows).toHaveCount(count);
        if (order) await expect(this.selectors.rows.locator(this.selectors.title)).toHaveText(order);
        if (dues) await expect(this.selectors.rows.locator(this.selectors.due)).toHaveText(dues);
        for (const item of [text ?? []].flat()) await expect(this.selectors.page).toContainText([item]);
    }

    /**
     * Checks one task.
     * @param title - Text of the task.
     * @param expected - Only what is given is checked.
     * @param expected.done - Whether it is ticked.
     * @param expected.priority - Name of its priority.
     * @param expected.due - Due line, or null for none.
     * @example await tasks.checkTask('Call dentist', { priority: 'Normal', due: null });
     */
    async checkTask(title: string, { done, priority, due }: RowExpectations) {
        await this.reveal(this.selectors.row(title));
        const row = this.selectors.row(title);

        await expect(row.locator(this.selectors.title)).toHaveText(title);
        if (done !== undefined) await expect(row.locator(this.selectors.checkbox)).toBeChecked({ checked: done });
        if (priority !== undefined) await expect(row.locator(this.selectors.priority)).toHaveText(priority);
        switch (due) {
            case undefined:
                break;
            case null:
                await expect(row.locator(this.selectors.due)).toHaveCount(0);
                break;
            default:
                await expect(row.locator(this.selectors.due)).toHaveText(due);
        }
    }

    /**
     * Ticks or reopens a task and waits for its box to follow.
     * @param title - Title of the task.
     * @param isDone - Whether it should be done afterwards.
     */
    private async setDone(title: string, isDone: boolean) {
        await this.reveal(this.selectors.row(title));
        const box = this.selectors.row(title).locator(this.selectors.checkbox);
        await expect(box).toBeChecked({ checked: !isDone });
        await box.click();
        // A ticked task goes to the other half of the chapter.
        await expect
            .poll(() =>
                box.evaluateAll(
                    (boxes, wanted) => boxes.every((one) => (one as HTMLInputElement).checked === wanted),
                    isDone,
                ),
            )
            .toBe(true);
        await this.checkTask(title, { done: isDone });
    }
}
