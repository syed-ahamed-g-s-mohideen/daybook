import { expect, type Page } from '@playwright/test';
import selectors from './selectors';

/** Lists that can be ticked off and used again. */
export class ChecklistsPage {
    readonly selectors: ReturnType<typeof selectors>;

    constructor(private readonly page: Page) {
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/checklists');

    /**
     * @param name - Name of the new list.
     */
    async addList(name: string) {
        await this.selectors.nameInput.fill(name);
        await this.selectors.addListButton.click();
    }

    /**
     * @param list - List to add to.
     * @param text - The item.
     */
    async addItem(list: string, text: string) {
        await this.selectors.itemInput(list).fill(text);
        await this.selectors.addItemButton(list).click();
    }

    // click(), not check(): the box is redrawn from saved data.
    toggle = (list: string, text: string) => this.selectors.item(list, text).click();

    untickAll = (list: string) => this.selectors.untickAll(list).click();

    remove = (list: string, name: string) => this.selectors.deleteButton(list, name).click();

    /**
     * @param list - List to read.
     * @param done - Ticked items.
     * @param total - All items.
     */
    async verifyProgress(list: string, done: number, total: number) {
        await expect(this.selectors.progress(list)).toHaveText(`${done} of ${total} done`);
    }
}
