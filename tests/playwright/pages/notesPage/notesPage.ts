import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import selectors from './selectors';

/** Chapter 04 — Notes: pinned sticky notes and searchable note board. */
export class NotesPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/notes');

    /**
     * Opens + Stick Note modal, fills title/body/color, and saves.
     * @param title - Note title.
     * @param body - Note body text.
     * @param colorIdx - Optional sticker color index (0..3).
     */
    async addNote(title: string, body: string, colorIdx?: number) {
        await this.selectors.openNoteModal.click();
        await this.selectors.noteTitleInput.fill(title);
        await this.selectors.noteBodyInput.fill(body);
        if (colorIdx !== undefined) await this.selectors.noteColor(colorIdx).click();
        await this.selectors.modalSubmit.click();
    }

    /**
     * Opens a note in edit mode, replaces title/body, and saves.
     * @param currentTitle - Existing note title to open.
     * @param nextTitle - Replacement title.
     * @param nextBody - Replacement body.
     */
    async saveEdit(currentTitle: string, nextTitle: string, nextBody: string) {
        await this.selectors.editButton(currentTitle).click();
        await this.selectors.noteTitleInput.fill(nextTitle);
        await this.selectors.noteBodyInput.fill(nextBody);
        await this.selectors.modalSubmit.click();
    }

    search = (query: string) => this.selectors.searchInput.fill(query);

    togglePin = (title: string) => this.selectors.pinButton(title).click();

    openEdit = (title: string) => this.selectors.editButton(title).click();

    deleteNote = (title: string) => this.selectors.deleteButton(title).click();

    async verifyPinnedTitles(titles: string[]) {
        await expect(this.selectors.pinnedTitles).toHaveText(titles);
    }

    async verifyAllTitles(titles: string[]) {
        await expect(this.selectors.allTitles).toHaveText(titles);
    }
}
