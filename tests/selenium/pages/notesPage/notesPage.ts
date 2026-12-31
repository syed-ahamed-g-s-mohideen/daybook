import type { EntryOptions, NoteForm } from '../../../forms';
import { BASE_URL } from '../../utils/browser';
import {
    click,
    contentsOf,
    fill,
    verifyContains,
    verifyRow,
    verifyShows,
    visible,
    waitGone,
} from '../../utils/element';
import { BookShell } from '../bookShell/bookShell';
import selectors from './selectors';

type NoteZone = 'pinned' | 'all';

type NoteActions = { search?: string; pin?: string[]; unpin?: string[]; remove?: string[] };

/**
 * Notes: pinned sticky notes, all notes board, search and modal editor.
 */
export class NotesPage extends BookShell {
    /**
     * Opens the Notes page.
     */
    async open() {
        await this.driver.get(`${BASE_URL}/#/notes`);
        await visible(this.driver, selectors.pinnedZone);
    }

    /**
     * Sticks a new note.
     * @param config - The note, as ModalPage.configureNote takes it.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await notes.addNote({ title: 'Garden', body: 'Water the basil', color: 1 });
     */
    async addNote(config: NoteForm, { submit = {} }: EntryOptions = {}) {
        await click(this.driver, selectors.openNoteModal);
        await this.modal.configureNote(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Opens a note and changes it.
     * @param title - Its heading now.
     * @param config - The fields to change; the others stay.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await notes.editNote('Recipe', { body: 'Add saffron' });
     */
    async editNote(title: string, config: NoteForm, { submit = {} }: EntryOptions = {}) {
        await click(this.driver, selectors.edit(title));
        await this.modal.checkDialog({ heading: 'Edit Sticker Note' });
        await this.modal.checkNoteForm({ title });
        await this.modal.configureNote(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Searches, pins, unpins and deletes notes, waiting for each change.
     * @param actions - What to do, in this order.
     * @param actions.search - Phrase to filter by; an empty string clears the search.
     * @param actions.pin - Headings of notes to pin.
     * @param actions.unpin - Headings of notes to unpin.
     * @param actions.remove - Headings of notes to delete.
     * @example await notes.configureNotes({ pin: ['Garden'] });
     */
    async configureNotes({ search, pin = [], unpin = [], remove = [] }: NoteActions) {
        if (search !== undefined) await fill(this.driver, selectors.search, search);
        for (const title of pin) await this.setPinned(title, true);
        for (const title of unpin) await this.setPinned(title, false);
        for (const title of remove) {
            await click(this.driver, selectors.remove(title));
            await waitGone(this.driver, selectors.remove(title));
        }
    }

    /**
     * Checks the ordered note titles, or the text, of one notes area.
     * @param zone - Area to check.
     * @param expected - Only what is given is checked.
     * @param expected.titles - Headings from the first note on.
     * @param expected.text - Text to find in the area.
     * @example await notes.checkZone('pinned', { titles: ['Garden'] });
     */
    async checkZone(zone: NoteZone, { titles, text }: { titles?: string[]; text?: string }) {
        if (titles) await verifyShows(this.driver, () => contentsOf(this.driver, selectors.titles[zone]), titles);
        if (text !== undefined) {
            const area = zone === 'pinned' ? selectors.pinnedZone : selectors.allZone;

            await verifyContains(this.driver, area, text);
        }
    }

    /**
     * Presses the pin of a note and waits for it to follow.
     * @param title - Its heading.
     * @param isPinned - What the pin should become.
     */
    private async setPinned(title: string, isPinned: boolean) {
        await this.checkNote(title, { isPinned: !isPinned });
        await click(this.driver, selectors.pin(title));
        await this.checkNote(title, { isPinned });
    }

    /**
     * Checks one note.
     * @param title - Its heading.
     * @param expected - Only what is given is checked.
     * @param expected.body - All of its text.
     * @param expected.isPinned - Whether its pin is pressed.
     * @example await notes.checkNote('Recipe', { body: 'Add saffron at the end' });
     */
    async checkNote(title: string, { body, isPinned }: { body?: string; isPinned?: boolean }) {
        await verifyRow(this.driver, selectors.note, `Pin ${title}`, selectors.parts, { title, body });
        if (isPinned !== undefined) {
            /**
             * Reads whether the note is pinned.
             * @returns The aria-pressed value of its pin.
             */
            const read = async () => (await visible(this.driver, selectors.pin(title))).getAttribute('aria-pressed');

            await verifyShows(this.driver, read, `${isPinned}`);
        }
    }
}
