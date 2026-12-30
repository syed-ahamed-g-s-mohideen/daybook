import selectors from './selectors';

/** The Notes page. */
class NotesPage {
    open() {
        cy.visit('/#/notes');
        cy.get(selectors.title).should('have.text', 'Notes');
    }

    /**
     * Replaces what the editor holds.
     * @param title - Note title.
     * @param body - Note text.
     */
    fillForm(title: string, body: string) {
        cy.get(selectors.noteTitle).clear();
        cy.get(selectors.noteTitle).type(title);
        cy.get(selectors.body).clear();
        cy.get(selectors.body).type(body);
    }

    /**
     * Replaces the title and leaves the text as the editor has it.
     * @param title - Note title.
     */
    retitle(title: string) {
        cy.get(selectors.noteTitle).clear();
        cy.get(selectors.noteTitle).type(title);
    }

    /**
     * Replaces the text and leaves the title as the editor has it.
     * @param body - Note text.
     */
    rebody(body: string) {
        cy.get(selectors.body).clear();
        cy.get(selectors.body).type(body);
    }

    submit() {
        cy.get(selectors.save).click();
    }

    /**
     * Adds a note and waits for the form to clear.
     * @param title - Note title.
     * @param body - Note text.
     */
    add(title: string, body: string) {
        this.fillForm(title, body);
        this.submit();
        cy.get(selectors.noteTitle).should('have.value', '');
    }

    press(title: string, button: string) {
        cy.contains(selectors.note, title).contains(selectors.button, button).click();
    }

    delete(title: string) {
        cy.get(selectors.delete(title)).click();
    }

    /**
     * Drags one sticky note onto another.
     * @param fromTitle - Title of the dragged note.
     * @param toTitle - Title of the target note.
     */
    dragNote(fromTitle: string, toTitle: string) {
        const dataTransfer = new DataTransfer();
        cy.contains(selectors.note, fromTitle).trigger('dragstart', { dataTransfer });
        cy.contains(selectors.note, toTitle).trigger('dragover', { dataTransfer });
        cy.contains(selectors.note, toTitle).trigger('drop', { dataTransfer });
        cy.contains(selectors.note, fromTitle).trigger('dragend', { dataTransfer });
    }

    pinTwice(title: string) {
        cy.contains(selectors.note, title).contains(selectors.button, 'Pin').dblclick();
    }

    cancel() {
        cy.get(selectors.cancel).click();
    }

    verifyTitleFocused() {
        cy.get(selectors.noteTitle).should('be.focused');
    }

    verifyNoCancel() {
        cy.get(selectors.cancel).should('not.exist');
    }

    verifyNoError() {
        cy.get(selectors.error).should('not.exist');
    }

    /**
     * Searches titles and texts.
     * @param text - What to look for.
     */
    search(text: string) {
        cy.get(selectors.search).clear();
        cy.get(selectors.search).type(text);
    }

    /**
     * Verifies the notes shown, in order.
     * @param titles - Expected titles.
     */
    verifyNotes(titles: string[]) {
        cy.get(selectors.note).should('have.length', titles.length);
        titles.forEach((title, index) =>
            cy.get(selectors.note).eq(index).find(selectors.noteHeading).should('have.text', title),
        );
    }

    verifyBody(title: string, body: string) {
        cy.contains(selectors.note, title).find(selectors.noteBody).should('have.text', body);
    }

    /**
     * Verifies the heading, button and field values of the editor.
     * @param heading - "New note" or "Edit note".
     * @param title - Expected title field.
     * @param body - Expected text field.
     */
    verifyEditor(heading: 'New note' | 'Edit note', title: string, body: string) {
        cy.get(selectors.editorHeading).should('have.text', heading);
        cy.get(selectors.save).should('have.text', heading === 'New note' ? 'Add note' : 'Save changes');
        cy.get(selectors.noteTitle).should('have.value', title);
        cy.get(selectors.body).should('have.value', body);
    }

    verifyNoNotes() {
        cy.get(selectors.note).should('not.exist');
        cy.get(selectors.empty).should('have.text', 'No notes to show.');
    }

    verifyError(message: string) {
        cy.get(selectors.error).should('have.text', message);
    }
}

export default new NotesPage();
