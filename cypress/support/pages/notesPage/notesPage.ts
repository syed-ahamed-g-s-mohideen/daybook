import selectors from './selectors';

type NoteZone = 'pinned' | 'all';

/** The notes page: save notes, pin them, search, reorder by dragging, and edit. */
class NotesPage {
    /** Opens the Notes page. */
    open() {
        cy.visit('/#/notes');
    }

    /** Opens the dialog to create a new note. */
    openNewNoteModal() {
        cy.get(selectors.openNoteModal).click();
    }

    /** Filters visible notes by a search phrase, or clears the search when empty. */
    search(query: string) {
        cy.get(selectors.search).clear();
        if (query) cy.get(selectors.search).type(query);
    }

    /** Pins an unpinned note or unpins a pinned note. */
    togglePin(id: string) {
        cy.get(selectors.pinNote(id)).click();
    }

    /** Opens the edit dialog for a note. */
    editNote(id: string) {
        cy.get(selectors.editNote(id)).click();
    }

    /** Deletes a note. */
    deleteNote(id: string) {
        cy.get(selectors.delNote(id)).click();
    }

    /** Drags a note onto another note or into the pinned or unpinned area. */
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

    /** Simulates dropping onto a note or zone without dragging a note first. */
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

    /** Moves to the previous or next page of pinned or unpinned notes. */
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

    /** Checks the ordered note titles, visible text, or pager state for one notes area. */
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
