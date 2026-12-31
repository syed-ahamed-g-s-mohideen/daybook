import selectors from './selectors';

/** The Checklists page. Every action takes the name of the list it belongs to. */
class ChecklistsPage {
    open() {
        cy.visit('/#/checklists');
        cy.get(selectors.page).should('contain.text', 'Checklists');
    }

    getList(name: string) {
        return cy.contains(selectors.list, name);
    }

    /**
     * Types a name and presses "+ Checklist".
     * @param name - List name.
     */
    submitList(name: string) {
        cy.get(selectors.name).type(name);
        cy.get(selectors.save).click();
    }

    /**
     * Adds a checklist and waits for the form to clear.
     * @param name - List name.
     */
    addList(name: string) {
        this.submitList(name);
        cy.get(selectors.name).should('have.value', '');
    }

    /**
     * Types an item and presses "+ Item".
     * @param list - List name.
     * @param text - Item text.
     */
    submitItem(list: string, text: string) {
        this.getList(list).find(selectors.newItem).type(text);
        this.getList(list).find(selectors.addItem).click();
    }

    /**
     * Adds an item and waits for its form to clear.
     * @param list - List name.
     * @param text - Item text.
     */
    addItem(list: string, text: string) {
        this.submitItem(list, text);
        this.getList(list).find(selectors.newItem).should('have.value', '');
    }

    toggleItem(list: string, text: string) {
        this.getList(list).contains(selectors.item, text).find(selectors.checkbox).click();
    }

    /**
     * Deletes an item or a list with the space bar.
     * @param name - Text of the item, or name of the list.
     */
    deleteByKeyboard(name: string) {
        cy.get(selectors.delete(name)).focus();
        cy.press(Cypress.Keyboard.Keys.SPACE);
    }

    verifyDeleteHasFocus(name: string) {
        cy.get(selectors.delete(name)).should('have.focus');
    }

    delete(name: string) {
        cy.get(selectors.delete(name)).click();
    }

    edit(name: string) {
        cy.get(selectors.edit(name)).click();
    }

    cancel() {
        cy.get(selectors.cancel).click();
    }

    setName(value: string) {
        cy.get(selectors.name).clear();
        cy.get(selectors.name).type(value);
    }

    saveList() {
        cy.get(selectors.save).click();
    }

    untickAll(list: string) {
        this.getList(list).find(selectors.untickAll).click();
    }

    /**
     * Verifies the count and the width of the progress bar.
     * @param list - List name.
     * @param done - Ticked items.
     * @param total - All items.
     */
    verifyProgress(list: string, done: number, total: number) {
        this.getList(list).find(selectors.progress).should('have.text', `${done} of ${total} done`);
        this.getList(list)
            .find(selectors.bar)
            .should('have.attr', 'style')
            .and('contain', `width: ${total ? (100 * done) / total : 0}%`);
    }

    /**
     * Verifies whether an item is ticked.
     * @param list - List name.
     * @param text - Item text.
     * @param isDone - Whether it must be ticked.
     */
    verifyItem(list: string, text: string, isDone: boolean) {
        this.getList(list)
            .contains(selectors.item, text)
            .find(selectors.checkbox)
            .should(isDone ? 'be.checked' : 'not.be.checked');
    }

    verifyNoItem(list: string, text: string) {
        this.getList(list).should('not.contain.text', text);
    }

    /**
     * Verifies whether every control of a list is disabled, or none is.
     * @param list - List name.
     * @param isLocked - Whether they must be disabled.
     */
    verifyLocked(list: string, isLocked: boolean) {
        this.getList(list)
            .find(selectors.control)
            .should(($controls) => {
                expect($controls.filter(selectors.disabled)).to.have.length(isLocked ? $controls.length : 0);
            });
    }

    focusNewListName() {
        cy.get(selectors.name).focus();
    }

    verifyNewListNameFocused() {
        cy.get(selectors.name).should('be.focused');
    }

    verifyNoLists() {
        cy.get(selectors.list).should('not.exist');
        cy.get(selectors.empty).should('have.text', 'No checklists yet.');
    }

    verifyError(message: string) {
        cy.get(selectors.error).should('contain.text', message);
    }

    verifyItemKept(list: string, text: string) {
        this.getList(list).find(selectors.newItem).should('have.value', text);
    }
}

export default new ChecklistsPage();
