import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import selectors from './selectors';

type NewTask = { title: string; priority?: 'high' | 'normal' | 'low'; due?: string };
type TaskUpdates = { title?: string; priority?: 'high' | 'normal' | 'low'; due?: string };

/** Feature POM — the To-do page behind Today: tasks modal and row actions. */
export class TasksPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/tasks');

    /**
     * Opens the + Task modal, fills task fields, and submits.
     * @param task - Task details.
     */
    async addTask({ title, priority, due }: NewTask) {
        await this.selectors.openModal.click();
        await this.selectors.titleInput.fill(title);
        if (priority) await this.pickSelect('priority', priority);
        if (due !== undefined) await this.pickDate('taskDue', due);
        await this.selectors.modalSubmit.click();
    }

    /**
     * Opens the Edit Task modal for an existing row, updates given fields, and submits.
     * @param title - Current task title identifying the row.
     * @param updates - New field values to apply.
     */
    async editTask(title: string, { title: nextTitle, priority, due }: TaskUpdates) {
        await this.selectors.editButton(title).click();
        await expect(this.selectors.modalHeading).toHaveText('Edit Task');
        if (nextTitle !== undefined) await this.selectors.titleInput.fill(nextTitle);
        if (priority) await this.pickSelect('priority', priority);
        if (due !== undefined) await this.pickDate('taskDue', due);
        await this.selectors.modalSubmit.click();
    }

    toggle = (title: string) => this.selectors.checkbox(title).click();

    deleteTask = (title: string) => this.selectors.deleteButton(title).click();

    async verifyPriority(title: string, label: string) {
        await expect(this.selectors.row(title)).toContainText(label);
    }

    async verifyChecked(title: string, checked = true) {
        await expect(this.selectors.checkbox(title)).toBeChecked({ checked });
    }

    async verifyEmpty() {
        await expect(this.selectors.openTasks).toContainText('No open tasks');
    }

    async verifyCount(count: number) {
        await expect(this.selectors.rows).toHaveCount(count);
    }
}
