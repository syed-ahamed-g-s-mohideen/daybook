import selectors from './selectors';

/** The Notes page. */
class NotesPage {
    /** Opens the page. */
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

    /** Presses the save button of the editor. */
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

    /**
     * Presses a button of one note.
     * @param title - Note title.
     * @param button - "Pin", "Unpin" or "Edit".
     */
    press(title: string, button: string) {
        cy.contains(selectors.note, title).contains(selectors.button, button).click();
    }

    /**
     * Deletes a note.
     * @param title - Note title.
     */
    delete(title: string) {
        cy.get(selectors.delete(title)).click();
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

    /**
     * Verifies the text of one note.
     * @param title - Note title.
     * @param body - Expected text.
     */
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

    /** Verifies the message shown when no note matches. */
    verifyNoNotes() {
        cy.get(selectors.note).should('not.exist');
        cy.get(selectors.empty).should('have.text', 'No notes to show.');
    }

    /**
     * Verifies the failure shown under the heading.
     * @param message - Expected message.
     */
    verifyError(message: string) {
        cy.get(selectors.error).should('have.text', message);
    }
}

export default new NotesPage();
