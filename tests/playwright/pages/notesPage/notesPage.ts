import { expect, type Page } from '@playwright/test';
import selectors from './selectors';

/** Notes that can be searched, pinned and edited. */
export class NotesPage {
    readonly selectors: ReturnType<typeof selectors>;

    constructor(private readonly page: Page) {
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/notes');

    /**
     * Fills the editor and saves, whether it holds a new note or one being edited.
     * @param title - Note title.
     * @param body - Note text.
     */
    async save(title: string, body: string) {
        await this.selectors.titleInput.fill(title);
        await this.selectors.bodyInput.fill(body);
        await this.selectors.saveButton.click();
    }

    search = (words: string) => this.selectors.search.fill(words);

    pin = (title: string) => this.selectors.pin(title).click();

    unpin = (title: string) => this.selectors.unpin(title).click();

    edit = (title: string) => this.selectors.edit(title).click();

    deleteNote = (title: string) => this.selectors.deleteButton(title).click();

    /**
     * @param titles - Titles that must be listed, in order.
     */
    async verifyTitles(titles: string[]) {
        await expect(this.selectors.titles).toHaveText(titles);
    }
}
