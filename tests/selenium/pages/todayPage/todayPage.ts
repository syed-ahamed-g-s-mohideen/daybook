import { By, type WebDriver } from 'selenium-webdriver';
import { BASE_URL } from '../../utils/browser';
import {
    click,
    fill,
    selectBookOption,
    selectBookOptionByText,
    textsOf,
    verifyShows,
    visible,
    waitGone,
    withText,
} from '../../utils/element';
import selectors from './selectors';

/** Chapter 01 — Today: monthly KPIs, recurring bills, due tasks and today's events. */
export class TodayPage {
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
        await click(this.driver, selectors.openTaskModal);
        await visible(this.driver, selectors.modalForm);
        await fill(this.driver, selectors.taskTitle, title);
        await selectBookOption(this.driver, 'priority', priority);
        await click(this.driver, selectors.modalSubmit);
        await waitGone(this.driver, selectors.modalBackdrop);
        await withText(this.driver, selectors.taskRow, title);
    }

    /**
     * Edits an existing task's title and optional priority via the modal.
     * @param currentTitle - Current task title.
     * @param newTitle - Updated task title.
     * @param newPriority - Optional updated priority.
     */
    async editTask(currentTitle: string, newTitle: string, newPriority?: 'low' | 'normal' | 'high') {
        const row = await withText(this.driver, selectors.taskRow, currentTitle);

        await row.findElement(By.css(selectors.editTask)).click();
        await visible(this.driver, selectors.modalForm);
        await fill(this.driver, selectors.taskTitle, newTitle);
        if (newPriority) await selectBookOption(this.driver, 'priority', newPriority);
        await click(this.driver, selectors.modalSubmit);
        await waitGone(this.driver, selectors.modalBackdrop);
        await withText(this.driver, selectors.taskRow, newTitle);
    }

    /** @param title - Task whose checkbox to toggle. */
    async toggleTask(title: string) {
        const row = await withText(this.driver, selectors.taskRow, title);

        await row.findElement(By.css(selectors.checkbox)).click();
    }

    /** @param title - Task to delete. */
    async deleteTask(title: string) {
        const row = await withText(this.driver, selectors.taskRow, title);

        await row.findElement(By.css(selectors.deleteTask)).click();
    }

    /**
     * Adds a recurring bill via the Today modal.
     * @param entry - Bill details.
     * @param entry.name - Bill name.
     * @param entry.amount - Amount string.
     * @param entry.every - Recurrence cadence.
     * @param entry.category - Category slug.
     * @param entry.account - Optional account label when multiple accounts exist.
     */
    async addBill(entry: {
        name: string;
        amount: string;
        every: 'weekly' | 'monthly' | 'yearly';
        category: string;
        account?: string;
    }) {
        await click(this.driver, selectors.openBillModal);
        await visible(this.driver, selectors.modalForm);
        await fill(this.driver, selectors.billTitle, entry.name);
        await fill(this.driver, selectors.billAmount, entry.amount);
        await selectBookOption(this.driver, 'every', entry.every);
        await selectBookOption(this.driver, 'category', entry.category.toLowerCase());
        if (entry.account) await selectBookOptionByText(this.driver, 'billAccount', entry.account);
        await click(this.driver, selectors.modalSubmit);
        await waitGone(this.driver, selectors.modalBackdrop);
        await withText(this.driver, selectors.billRow, entry.name);
    }

    /** @param name - Recurring bill to mark paid. */
    async markBillPaid(name: string) {
        const row = await withText(this.driver, selectors.billRow, name);

        await row.findElement(By.css(selectors.payBill)).click();
    }

    /** @param name - Recurring bill to delete. */
    async deleteBill(name: string) {
        const row = await withText(this.driver, selectors.billRow, name);

        await row.findElement(By.css(selectors.deleteBill)).click();
    }

    async verifyEmptyBanner() {
        await visible(this.driver, selectors.emptyBanner);
    }

    async verifyTasks(rows: string[]) {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.taskRow), rows);
    }

    /**
     * Checks that a task row's checkbox reflects the saved done state.
     * @param title - Task title.
     * @param done - Expected checked state.
     */
    async verifyTaskDone(title: string, done: boolean) {
        const read = async () => {
            const row = await withText(this.driver, selectors.taskRow, title);

            return row.findElement(By.css(selectors.checkbox)).isSelected();
        };

        await verifyShows(this.driver, read, done);
    }

    /**
     * Verifies a recurring bill row shows the expected text fragments (e.g. name, amount, "PAID ✓").
     * @param name - Bill name.
     * @param fragments - Substrings expected inside that bill row.
     */
    async verifyBillContains(name: string, fragments: string[]) {
        const read = async () => {
            const row = await withText(this.driver, selectors.billRow, name);
            const text = (await row.getText()).replace(/\s+/g, ' ');

            return fragments.every((fragment) => text.includes(fragment));
        };

        await verifyShows(this.driver, read, true);
    }

    async verifyNoBills() {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.billRow), []);
    }

    /**
     * Verifies the Spent and Received KPI cards contain the expected formatted amounts.
     * @param spent - Formatted spent amount.
     * @param received - Formatted received amount.
     */
    async verifyKpis(spent: string, received: string) {
        const read = async () => {
            const spentText = await (await visible(this.driver, selectors.kpiSpent)).getText();
            const receivedText = await (await visible(this.driver, selectors.kpiReceived)).getText();

            return { spent: spentText.includes(spent), received: receivedText.includes(received) };
        };

        await verifyShows(this.driver, read, { spent: true, received: true });
    }
}
