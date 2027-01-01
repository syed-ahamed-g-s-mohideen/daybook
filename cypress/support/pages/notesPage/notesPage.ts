import modalPage from '../modalPage/modalPage';
import type { EntryOptions, NoteForm } from '../../../../tests/forms';
import selectors from './selectors';

type NoteZone = 'pinned' | 'all';

type ZoneExpectations = { titles?: string[]; text?: string; pager?: string | false };

type NoteExpectations = { body?: string; isPinned?: boolean; keepsColorThrough?: () => void };
type NoteActions = {
    search?: string;
    pin?: string[];
    unpin?: string[];
    remove?: string[];
    drag?: { from: string; to: NoteZone | string };
    pickUp?: string;
    turn?: { zone: NoteZone; dir: 'prev' | 'next' };
    times?: 1 | 2;
    isSaved?: boolean;
};

type PinChange = { isPinned: boolean; times: 1 | 2; isSaved: boolean };

/**
 * The notes page: save notes, pin them, search, reorder by dragging, and edit.
 */
class NotesPage {
    /**
     * Writes a new note.
     * @param config - The note, as ModalPage.configureNote takes it.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example notesPage.addNote({ title: 'Door code', color: 2 });
     */
    addNote(config: NoteForm, { submit = {} }: EntryOptions = {}) {
        cy.get(selectors.openNoteModal).click();
        modalPage.configureNote(config);
        if (submit) modalPage.submit(submit);
    }

    /**
     * Opens the edit dialog of a note.
     * @param title - Its heading.
     */
    openNote(title: string) {
        cy.get(selectors.editNote(title)).click();
        modalPage.checkDialog({ heading: 'Edit Sticker Note' });
        modalPage.checkNoteForm({ title });
    }

    /**
     * Opens a note and changes it.
     * @param title - Title of the note.
     * @param config - What to change.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example notesPage.editNote('Recipes', { body: 'Tomato soup' });
     */
    editNote(title: string, config: NoteForm, { submit = {} }: EntryOptions = {}) {
        this.openNote(title);
        modalPage.configureNote(config);
        if (submit) modalPage.submit(submit);
    }

    /**
     * Expands or folds a long note and checks what shows.
     * @param isWhole - Whether all of it should be shown afterwards.
     */
    showWholeText(isWhole: boolean) {
        cy.get(selectors.readButton).click();
        this.checkLongText({ isWhole, button: isWhole ? 'Show less' : 'Read more' });
    }

    /**
     * Checks a long note.
     * @param expected - Only what is given is checked.
     * @param expected.isWhole - Whether all of its text can be seen.
     * @param expected.button - Text of the button under it, or null when it has none.
     * @example notesPage.checkLongText({ isWhole: false, button: 'Read more' });
     */
    checkLongText({ isWhole, button }: { isWhole?: boolean; button?: string | null }) {
        if (isWhole !== undefined) {
            cy.get(selectors.noteText).should(([text]) => {
                expect(text.scrollHeight <= text.clientHeight + 1).to.equal(isWhole);
            });
        }
        switch (button) {
            case undefined:
                break;
            case null:
                cy.get(selectors.readButton).should('not.exist');
                break;
            default:
                cy.get(selectors.readButton).should('have.text', button);
        }
    }

    /**
     * Searches, pins, deletes, drags and pages the notes of the board.
     * @param actions - What to do, in this order.
     * @param actions.search - Words to look for; an empty string shows every note.
     * @param actions.pin - Titles of notes to pin.
     * @param actions.unpin - Titles of notes to unpin.
     * @param actions.remove - Titles of notes to delete.
     * @param actions.drag - Drags one note onto another, or onto "pinned" or "all".
     * @param actions.pickUp - Takes hold of a note and does not let go.
     * @param actions.turn - Arrow of the pages of one zone.
     * @param actions.times - 2 presses a pin or a delete button twice in a row.
     * @param actions.isSaved - False to press without waiting for the result, for a change that is held or refused.
     * @example notesPage.configureNotes({ pin: ['Movies'] });
     */
    configureNotes({
        search,
        pin = [],
        unpin = [],
        remove = [],
        drag,
        pickUp,
        turn,
        times = 1,
        isSaved = true,
    }: NoteActions) {
        if (search !== undefined) {
            cy.get(selectors.search).clear();
            if (search) cy.get(selectors.search).type(search);
            cy.get(selectors.search).should('have.value', search);
        }
        for (const title of pin) this.setPinned(title, { isPinned: true, times, isSaved });
        for (const title of unpin) this.setPinned(title, { isPinned: false, times, isSaved });
        for (const title of remove) {
            if (times === 2) cy.get(selectors.delNote(title)).dblclick();
            else cy.get(selectors.delNote(title)).click();
            if (isSaved) cy.get(selectors.delNote(title)).should('not.exist');
        }
        if (drag) {
            const dataTransfer = new DataTransfer();
            this.card(drag.from).trigger('dragstart', { dataTransfer });
            this.destination(drag.to).trigger('dragover', { dataTransfer });
            this.destination(drag.to).trigger('drop', { dataTransfer });
            this.card(drag.from).trigger('dragend', { dataTransfer });
        }
        if (pickUp !== undefined) this.card(pickUp).trigger('dragstart', { dataTransfer: new DataTransfer() });
        if (turn) cy.get(selectors.turn[turn.zone][turn.dir]).click();
    }

    /**
     * Drops onto a note or area without dragging a note first.
     * @param target - Area to drop in, or the heading of the note to drop on.
     */
    dropWithoutDrag(target: NoteZone | string) {
        this.destination(target).trigger('dragover');
        this.destination(target).trigger('drop');
    }

    /**
     * Checks the ordered note titles, visible text, or pager state for one notes area.
     * @param zone - Area to check.
     * @param expected - Only what is given is checked.
     * @param expected.titles - Headings from the first note on.
     * @param expected.text - Text to find in the area.
     * @param expected.pager - Text of its pager, or false for no pager.
     * @example notesPage.checkZone('pinned', { titles: ['Pinned Idea'], pager: '1/2' });
     */
    checkZone(zone: NoteZone, { titles, text, pager }: ZoneExpectations) {
        const root = selectors.zone[zone];

        if (titles) {
            cy.get(root).find(selectors.stickyNote).should('have.length', titles.length);
            titles.forEach((title, idx) => {
                cy.get(root).find(selectors.stickyNote).eq(idx).find(selectors.title).should('have.text', title);
            });
        }
        if (text !== undefined) cy.get(root).should('contain.text', text);
        switch (pager) {
            case undefined:
                break;
            case false:
                cy.get(selectors.pager[zone]).should('not.exist');
                break;
            default:
                cy.get(selectors.pager[zone]).should('have.attr', 'data-page', pager);
        }
    }

    /**
     * Checks one note.
     * @param title - Its heading.
     * @param expected - Only what is given is checked.
     * @param expected.body - All of its text.
     * @param expected.isPinned - Whether its pin is pressed.
     * @example notesPage.checkNote('Reading list', { body: 'Updated body', isPinned: false });
     * @param expected.keepsColorThrough - Action that must not change the color.
     */
    checkNote(title: string, { body, isPinned, keepsColorThrough }: NoteExpectations) {
        this.card(title).find(selectors.title).should('have.text', title);
        if (keepsColorThrough !== undefined) {
            this.card(title)
                .invoke('css', 'background-color')
                .then((color) => {
                    keepsColorThrough();
                    this.card(title).invoke('css', 'background-color').should('equal', color);
                });
        }
        if (body !== undefined) this.card(title).find(selectors.body).should('have.text', body);
        if (isPinned !== undefined) cy.get(selectors.pinNote(title)).should('have.attr', 'aria-pressed', `${isPinned}`);
    }

    /**
     * Finds the sticker of a note by its pin.
     * @param title - Its heading.
     * @returns The sticker.
     */
    private card(title: string) {
        return cy.get(selectors.pinNote(title)).parents(selectors.stickyNote);
    }

    /**
     * Finds where to drop a note.
     * @param target - Area, or heading of a note.
     * @returns The area or the note.
     */
    private destination(target: string) {
        if (target === 'pinned' || target === 'all') return cy.get(selectors.zone[target]);
        return this.card(target);
    }

    /**
     * Presses the pin of a note once or twice, and waits for it to change.
     * @param title - Title of the note.
     * @param change - What to do.
     * @param change.isPinned - Whether the note should be pinned afterwards.
     * @param change.times - 2 presses twice, which still changes it once.
     * @param change.isSaved - False to not wait for the change.
     */
    private setPinned(title: string, { isPinned, times, isSaved }: PinChange) {
        cy.get(selectors.pinNote(title)).should('have.attr', 'aria-pressed', `${!isPinned}`);
        if (times === 2) cy.get(selectors.pinNote(title)).dblclick();
        else cy.get(selectors.pinNote(title)).click();
        if (isSaved) cy.get(selectors.pinNote(title)).should('have.attr', 'aria-pressed', `${isPinned}`);
    }
}

export default new NotesPage();
