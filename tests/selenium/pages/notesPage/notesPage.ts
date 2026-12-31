import { By, type WebDriver } from 'selenium-webdriver';
import { BASE_URL } from '../../utils/browser';
import { click, fill, textsOf, verifyShows, visible, waitGone, withText } from '../../utils/element';
import selectors from './selectors';

/** Chapter 04 — Notes: pinned sticky notes, all notes board, search and modal editor. */
export class NotesPage {
    constructor(private readonly driver: WebDriver) {}

    async open() {
        await this.driver.get(`${BASE_URL}/#/notes`);
        await visible(this.driver, selectors.pinnedZone);
    }

    /**
     * Adds a sticky note via the Notes modal.
     * @param title - Note title.
     * @param body - Note text.
     * @param colorIdx - Optional sticky color swatch index (0..3).
     */
    async addNote(title: string, body: string, colorIdx?: number) {
        await click(this.driver, selectors.openNoteModal);
        await visible(this.driver, selectors.modalForm);
        await fill(this.driver, selectors.title, title);
        await fill(this.driver, selectors.body, body);
        if (colorIdx !== undefined) await click(this.driver, selectors.color(colorIdx));
        await click(this.driver, selectors.modalSubmit);
        await waitGone(this.driver, selectors.modalBackdrop);
        await withText(this.driver, selectors.note, title);
    }

    /** @param title - Note to pin or unpin. */
    async togglePin(title: string) {
        const card = await withText(this.driver, selectors.note, title);

        await card.findElement(By.css(selectors.pin)).click();
    }

    /**
     * Opens the edit modal for a note and replaces its body text.
     * @param title - Note to change.
     * @param body - Its new text.
     */
    async editBody(title: string, body: string) {
        const card = await withText(this.driver, selectors.note, title);

        await card.findElement(By.css(selectors.edit)).click();
        await visible(this.driver, selectors.modalForm);
        await fill(this.driver, selectors.body, body);
        await click(this.driver, selectors.modalSubmit);
        await waitGone(this.driver, selectors.modalBackdrop);
    }

    /** @param title - Note to delete. */
    async deleteNote(title: string) {
        const card = await withText(this.driver, selectors.note, title);

        await card.findElement(By.css(selectors.remove)).click();
    }

    async search(text: string) {
        await fill(this.driver, selectors.search, text);
    }

    async verifyPinned(titles: string[]) {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.pinnedNoteTitle), titles);
    }

    async verifyUnpinned(titles: string[]) {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.unpinnedNoteTitle), titles);
    }

    /**
     * @param title - Note title.
     * @param body - Text it should hold.
     */
    async verifyBody(title: string, body: string) {
        const read = async () => textsOf(await withText(this.driver, selectors.note, title), selectors.noteBody);

        await verifyShows(this.driver, read, [body]);
    }

    /** Verifies no sticky notes are displayed and the empty-search message appears. */
    async verifyNoMatches() {
        await this.verifyPinned([]);
        await this.verifyUnpinned([]);
        await verifyShows(
            this.driver,
            async () =>
                (await visible(this.driver, selectors.allZone))
                    .getText()
                    .then((t) => t.includes('No matching notes found.')),
            true,
        );
    }
}
