import { By, type WebDriver } from 'selenium-webdriver';
import { BASE_URL } from '../../utils/browser';
import { click, fill, selectBookOption, textsOf, verifyShows, visible, waitGone, withText } from '../../utils/element';
import selectors from './selectors';

/** Today chapter task modal and row assertions. */
export class TasksPage {
    constructor(private readonly driver: WebDriver) {}

    async open() {
        await this.driver.get(`${BASE_URL}/#/`);
        await visible(this.driver, selectors.tasksCard);
    }

    /**
     * Adds a task via the Today modal.
     * @param title - Task title.
     * @param priority - "low", "normal" or "high".
     */
    async addTask(title: string, priority: 'low' | 'normal' | 'high') {
        await click(this.driver, selectors.openModal);
        await visible(this.driver, selectors.modalForm);
        await fill(this.driver, selectors.title, title);
        await selectBookOption(this.driver, 'priority', priority);
        await click(this.driver, selectors.modalSubmit);
        await waitGone(this.driver, selectors.modalBackdrop);
        await withText(this.driver, selectors.task, title);
    }

    /**
     * Edits an existing task's title and optional priority via the modal.
     * @param currentTitle - Current task title.
     * @param newTitle - Updated task title.
     * @param newPriority - Optional updated priority.
     */
    async editTask(currentTitle: string, newTitle: string, newPriority?: 'low' | 'normal' | 'high') {
        const row = await withText(this.driver, selectors.task, currentTitle);

        await row.findElement(By.css(selectors.edit)).click();
        await visible(this.driver, selectors.modalForm);
        await fill(this.driver, selectors.title, newTitle);
        if (newPriority) await selectBookOption(this.driver, 'priority', newPriority);
        await click(this.driver, selectors.modalSubmit);
        await waitGone(this.driver, selectors.modalBackdrop);
        await withText(this.driver, selectors.task, newTitle);
    }

    /** @param title - Task whose checkbox to click. */
    async tick(title: string) {
        const row = await withText(this.driver, selectors.task, title);

        await row.findElement(By.css(selectors.checkbox)).click();
    }

    /** @param title - Task to delete. */
    async deleteTask(title: string) {
        const row = await withText(this.driver, selectors.task, title);

        await row.findElement(By.css(selectors.remove)).click();
    }

    async verifyTasks(rows: string[]) {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.task), rows);
    }

    /**
     * The box changes only after the server has saved and the list has loaded again.
     * @param title - Task title.
     * @param done - Whether it should be ticked.
     */
    async verifyDone(title: string, done: boolean) {
        const read = async () => {
            const row = await withText(this.driver, selectors.task, title);

            return row.findElement(By.css(selectors.checkbox)).isSelected();
        };

        await verifyShows(this.driver, read, done);
    }
}
