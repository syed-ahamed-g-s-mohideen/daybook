import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import type { EntryOptions, NoteForm } from '../../../forms';
import selectors from './selectors';

type NoteZone = 'pinned' | 'all';
type NoteActions = {
    search?: string;
    pin?: string[];
    unpin?: string[];
    remove?: string[];
    drag?: { from: string; to: string };
};

type ZoneExpectations = { titles?: string[]; text?: string; pager?: string };

type NoteExpectations = { body?: string; isPinned?: boolean };

/**
 * The notes page: save notes, pin them, search, reorder by dragging, and edit.
 */
export class NotesPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    /**
     * Binds the notes page to a browser page.
     * @param page - Page that shows the book.
     */
    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    /**
     * Writes a new note.
     * @param config - The note, as ModalPage.configureNote takes it.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await notesPage.addNote({ title: 'Door code', color: 2 });
     */
    async addNote(config: NoteForm, { submit = {} }: EntryOptions = {}) {
        await this.reveal(this.selectors.openNoteModal);
        await this.selectors.openNoteModal.click();
        await this.modal.configureNote(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Opens the edit dialog of a note.
     * @param title - Its heading.
     */
    async openNote(title: string) {
        await this.reveal(this.selectors.edit(title));
        await this.selectors.edit(title).click();
        await this.modal.checkDialog({ heading: 'Edit Sticker Note' });
        await this.modal.checkNoteForm({ title });
    }

    /**
     * Opens a note and changes it.
     * @param title - Title of the note.
     * @param config - What to change.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await notesPage.editNote('Recipes', { body: 'Tomato soup' });
     */
    async editNote(title: string, config: NoteForm, { submit = {} }: EntryOptions = {}) {
        await this.openNote(title);
        await this.modal.configureNote(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Searches, pins, deletes and reorders the notes of the board.
     * @param actions - What to do, in this order.
     * @param actions.search - Words to look for; an empty string shows every note.
     * @param actions.pin - Titles of notes to pin.
     * @param actions.unpin - Titles of notes to unpin.
     * @param actions.remove - Titles of notes to delete.
     * @param actions.drag - Drags one note onto another, or onto "pinned" or "all".
     * @example await notesPage.configureNotes({ pin: ['Movies'] });
     */
    async configureNotes({ search, pin = [], unpin = [], remove = [], drag }: NoteActions) {
        if (search !== undefined) {
            await this.reveal(this.selectors.search);
            await this.selectors.search.fill(search);
            await expect(this.selectors.search).toHaveValue(search);
        }
        for (const title of pin) await this.setPinned(title, true);
        for (const title of unpin) await this.setPinned(title, false);
        for (const title of remove) {
            await this.reveal(this.selectors.remove(title));
            await this.selectors.remove(title).click();
            await expect(this.selectors.remove(title)).toHaveCount(0);
        }
        if (drag) {
            const { from, to } = drag;
            const target = to === 'pinned' || to === 'all' ? this.selectors.zone[to] : this.selectors.note(to);
            await this.selectors.note(from).dragTo(target);
        }
    }

    /**
     * Checks the ordered note titles, visible text, or pager state for one notes area.
     * @param zone - Area to check.
     * @param expected - Only what is given is checked.
     * @param expected.titles - Headings from the first note on.
     * @param expected.text - Text to find in the area.
     * @param expected.pager - Text of its pager.
     * @example await notes.checkZone('pinned', { titles: ['Movies'] });
     */
    async checkZone(zone: NoteZone, { titles, text, pager }: ZoneExpectations) {
        await this.reveal(this.selectors.zone[zone]);
        const root = this.selectors.zone[zone];

        if (titles) {
            await expect(root.locator(this.selectors.stickyNotes).locator(this.selectors.title)).toHaveText(titles);
        }
        if (text !== undefined) await expect(root).toContainText(text);
        if (pager !== undefined) await expect(this.selectors.pager[zone]).toHaveAttribute('data-page', pager);
    }

    /**
     * Checks one note.
     * @param title - Its heading.
     * @param expected - Only what is given is checked.
     * @param expected.body - All of its text.
     * @param expected.isPinned - Whether its pin is pressed.
     * @example await notes.checkNote('Films', { body: 'First\nSecond', isPinned: true });
     */
    async checkNote(title: string, { body, isPinned }: NoteExpectations) {
        await this.reveal(this.selectors.note(title));
        const card = this.selectors.note(title);

        await expect(card.locator(this.selectors.title)).toHaveText(title);
        if (body !== undefined) await expect(card.locator(this.selectors.body)).toHaveText(body);
        if (isPinned !== undefined) {
            await expect(this.selectors.pin(title)).toHaveAttribute('aria-pressed', `${isPinned}`);
        }
    }

    /**
     * Presses the pin of a note and waits for it to change.
     * @param title - Title of the note.
     * @param isPinned - Whether the note should be pinned afterwards.
     */
    private async setPinned(title: string, isPinned: boolean) {
        await this.reveal(this.selectors.pin(title));
        const pin = this.selectors.pin(title);
        await expect(pin).toHaveAttribute('aria-pressed', `${!isPinned}`);
        await pin.click();
        // The note goes to the other half of the chapter.
        await expect
            .poll(() =>
                pin.evaluateAll(
                    (pins, wanted) => pins.every((one) => one.getAttribute('aria-pressed') === wanted),
                    `${isPinned}`,
                ),
            )
            .toBe(true);
        await this.reveal(pin);
        await expect(pin).toHaveAttribute('aria-pressed', `${isPinned}`);
    }
}
