import selectors from './selectors';

type NoteZone = 'pinned' | 'all';

/** The notes page: save notes, pin them, search, reorder by dragging, and edit. */
class NotesPage {
    /** Opens the Notes page. */
    open() {
        cy.visit('/#/notes');
    }

    /** Shows the rest of a long note, or hides it again. */
    toggleWholeText() {
        cy.get(selectors.readButton).click();
    }

    verifyReadButton(text: string | null) {
        if (text === null) cy.get(selectors.readButton).should('not.exist');
        else cy.get(selectors.readButton).should('have.text', text);
    }

    /**
     * Checks whether all of the note's text can be seen.
     * @param isWhole - Whether it should.
     */
    verifyWholeText(isWhole: boolean) {
        cy.get(selectors.noteText).should(([text]) => {
            expect(text.scrollHeight <= text.clientHeight + 1).to.equal(isWhole);
        });
    }

    /**
     * Reads the color of a note.
     * @param id - Id of the note.
     * @returns Its background.
     */
    colorOf(id: string) {
        return cy.get(selectors.noteCard(id)).invoke('css', 'background-color');
    }

    /** Opens the dialog to create a new note. */
    openNewNoteModal() {
        cy.get(selectors.openNoteModal).click();
    }

    /**
     * Filters visible notes by a search phrase, or clears the search when empty.
     * @param query - Text to type, or an empty string to clear the search.
     */
    search(query: string) {
        cy.get(selectors.search).clear();
        if (query) cy.get(selectors.search).type(query);
    }

    /**
     * Pins an unpinned note or unpins a pinned note.
     * @param id - Id of the note.
     */
    togglePin(id: string) {
        cy.get(selectors.pinNote(id)).click();
    }

    /**
     * Presses the pin of a note twice in a row.
     * @param id - Id of the note.
     */
    togglePinTwice(id: string) {
        cy.get(selectors.pinNote(id)).dblclick();
    }

    /**
     * Presses the delete button of a note twice in a row.
     * @param id - Id of the note.
     */
    deleteNoteTwice(id: string) {
        cy.get(selectors.delNote(id)).dblclick();
    }

    /**
     * Opens the edit dialog for a note.
     * @param id - Id of the note.
     */
    editNote(id: string) {
        cy.get(selectors.editNote(id)).click();
    }

    /**
     * Deletes a note.
     * @param id - Id of the note.
     */
    deleteNote(id: string) {
        cy.get(selectors.delNote(id)).click();
    }

    /**
     * Drags a note onto another note or into the pinned or unpinned area.
     * @param fromId - Id of the note to drag.
     * @param target - Area to drop it in, or the id of the note to drop it on.
     */
    dragNote(fromId: string, target: NoteZone | string) {
        const dataTransfer = new DataTransfer();
        const destination =
            target === 'pinned'
                ? selectors.pinnedZone
                : target === 'all'
                  ? selectors.allZone
                  : selectors.noteCard(target);
        cy.get(selectors.noteCard(fromId)).trigger('dragstart', { dataTransfer });
        cy.get(destination).trigger('dragover', { dataTransfer });
        cy.get(destination).trigger('drop', { dataTransfer });
        cy.get(selectors.noteCard(fromId)).trigger('dragend', { dataTransfer });
    }

    /**
     * Picks a note up and keeps holding it.
     * @param id - Id of the note.
     */
    pickUpNote(id: string) {
        cy.get(selectors.noteCard(id)).trigger('dragstart', { dataTransfer: new DataTransfer() });
    }

    /**
     * Simulates dropping onto a note or zone without dragging a note first.
     * @param target - Area to drop in, or the id of the note to drop on.
     */
    dropWithoutDrag(target: NoteZone | string) {
        const destination =
            target === 'pinned'
                ? selectors.pinnedZone
                : target === 'all'
                  ? selectors.allZone
                  : selectors.noteCard(target);
        cy.get(destination).trigger('dragover');
        cy.get(destination).trigger('drop');
    }

    /**
     * Moves to the previous or next page of pinned or unpinned notes.
     * @param zone - Area whose pages to turn.
     * @param dir - Direction to turn.
     */
    turnPage(zone: 'pinned' | 'notes', dir: 'prev' | 'next') {
        const target =
            zone === 'pinned'
                ? dir === 'prev'
                    ? selectors.prevPinned
                    : selectors.nextPinned
                : dir === 'prev'
                  ? selectors.prevNotes
                  : selectors.nextNotes;
        cy.get(target).click();
    }

    /**
     * Checks the ordered note titles, visible text, or pager state for one notes area.
     * @param zone - Area to check.
     * @param expected - Titles in order, text to find, and pager state. Only what is given is checked.
     */
    verifyZone(zone: NoteZone, { titles, text, pager }: { titles?: string[]; text?: string; pager?: string }) {
        const root = zone === 'pinned' ? selectors.pinnedZone : selectors.allZone;
        const pagerSel = zone === 'pinned' ? selectors.pagerPinned : selectors.pagerNotes;
        if (titles) {
            cy.get(root).find(selectors.stickyNote).should('have.length', titles.length);
            titles.forEach((title, idx) => {
                cy.get(root).find(selectors.stickyNote).eq(idx).should('contain.text', title);
            });
        }
        if (text !== undefined) cy.get(root).should('contain.text', text);
        if (pager !== undefined) cy.get(pagerSel).should('contain.text', pager);
    }
}

export default new NotesPage();
