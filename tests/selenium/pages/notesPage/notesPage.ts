import { By, type WebDriver } from 'selenium-webdriver';
import { BASE_URL } from '../../utils/browser';
import { click, fill, textsOf, verifyShows, visible, withText } from '../../utils/element';
import selectors from './selectors';

/** Notes that can be searched, pinned and edited. */
export class NotesPage {
    /** @param driver - The browser. */
    constructor(private readonly driver: WebDriver) {}

    /** Goes to the notes page. */
    async open() {
        await this.driver.get(`${BASE_URL}/#/notes`);
        await visible(this.driver, selectors.title);
    }

    /**
     * @param title - Note title.
     * @param body - Note text.
     */
    async addNote(title: string, body: string) {
        await fill(this.driver, selectors.title, title);
        await fill(this.driver, selectors.body, body);
        await click(this.driver, selectors.save);
        await withText(this.driver, selectors.noteTitle, title);
    }

    /** @param title - Note to pin. */
    async pin(title: string) {
        const card = await withText(this.driver, selectors.note, title);

        await card.findElement(By.xpath(selectors.pin)).click();
    }

    /**
     * @param title - Note to change.
     * @param body - Its new text.
     */
    async editBody(title: string, body: string) {
        const card = await withText(this.driver, selectors.note, title);

        await card.findElement(By.xpath(selectors.edit)).click();
        await withText(this.driver, selectors.editorHeading, 'Edit note');
        await fill(this.driver, selectors.body, body);
        await click(this.driver, selectors.save);
    }

    /** @param title - Note to delete. */
    async deleteNote(title: string) {
        const card = await withText(this.driver, selectors.note, title);

        await card.findElement(By.css(selectors.remove)).click();
    }

    /** @param text - What to search for. Empty shows everything. */
    async search(text: string) {
        await fill(this.driver, selectors.search, text);
    }

    /** @param titles - Titles of the notes shown, in order. */
    async verifyShown(titles: string[]) {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.noteTitle), titles);
    }

    /**
     * @param title - Note title.
     * @param body - Text it should hold.
     */
    async verifyBody(title: string, body: string) {
        const read = async () => textsOf(await withText(this.driver, selectors.note, title), selectors.noteBody);

        await verifyShows(this.driver, read, [body]);
    }

    /** Checks that the page says there is nothing to show. */
    async verifyNothingShown() {
        await this.verifyShown([]);
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.empty), ['No notes to show.']);
    }
}
