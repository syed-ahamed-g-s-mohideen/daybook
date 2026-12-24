import { By, type WebDriver } from 'selenium-webdriver';
import { BASE_URL } from '../../utils/browser';
import { click, clickWithText, fill, textsOf, verifyShows, visible, withText } from '../../utils/element';
import selectors from './selectors';

/** The to-do list. */
export class TasksPage {
    /** @param driver - The browser. */
    constructor(private readonly driver: WebDriver) {}

    /** Goes to the to-do page. */
    async open() {
        await this.driver.get(`${BASE_URL}/#/tasks`);
        await visible(this.driver, selectors.title);
    }

    /**
     * @param title - Task title.
     * @param priority - low, normal or high.
     */
    async addTask(title: string, priority: string) {
        await fill(this.driver, selectors.title, title);
        await clickWithText(this.driver, selectors.priorityOption, priority);
        await click(this.driver, selectors.save);
        await withText(this.driver, selectors.task, title);
    }

    /** @param title - Task whose box to click. */
    async tick(title: string) {
        const task = await withText(this.driver, selectors.task, title);

        await task.findElement(By.css(selectors.checkbox)).click();
    }

    /** @param name - All, Open or Done. */
    async filter(name: string) {
        await clickWithText(this.driver, selectors.filter, name);
    }

    /** @param title - Task to delete. */
    async deleteTask(title: string) {
        const task = await withText(this.driver, selectors.task, title);

        await task.findElement(By.css(selectors.remove)).click();
    }

    /** @param rows - Every task shown, as title and priority. */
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
            const task = await withText(this.driver, selectors.task, title);

            return task.findElement(By.css(selectors.checkbox)).isSelected();
        };

        await verifyShows(this.driver, read, done);
    }
}
