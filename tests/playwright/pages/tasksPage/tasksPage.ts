import { expect, type Page } from '@playwright/test';
import selectors from './selectors';

type NewTask = { title: string; due?: string; priority?: string };

/** The to-do list. */
export class TasksPage {
    readonly selectors: ReturnType<typeof selectors>;

    constructor(private readonly page: Page) {
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/tasks');

    /**
     * @param task - What to add.
     */
    async addTask({ title, due, priority }: NewTask) {
        await this.selectors.titleInput.fill(title);
        if (due) await this.selectors.dueInput.fill(due);
        if (priority) await this.selectors.prioritySelect.selectOption(priority);
        await this.selectors.addButton.click();
    }

    /**
     * Adds tasks one after another from inside the page, each as soon as the last is saved. Clicks from the
     * test would be too far apart for two windows to be saving at the same moment.
     * @param titles - What to add.
     */
    async addAtOnce(titles: string[]) {
        await this.selectors.titleInput.evaluate(async (input: HTMLInputElement, all) => {
            for (const title of all) {
                input.value = title;
                input.form!.requestSubmit();
                while (input.value) await new Promise((resolve) => setTimeout(resolve, 1));
            }
        }, titles);
    }

    // click(), not check(): the box is redrawn from saved data.
    toggle = (title: string) => this.selectors.checkbox(title).click();

    show = (name: string) => this.selectors.filter(name).click();

    deleteTask = (title: string) => this.selectors.deleteButton(title).click();

    async verifyTitles(titles: string[]) {
        await expect(this.selectors.rows).toHaveText(titles.map((title) => new RegExp(title)));
    }
}
