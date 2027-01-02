import selectors from './selectors';

type ListChanges = {
    add?: string[];
    tick?: string[];
    untick?: string[];
    remove?: string[];
    rename?: string;
    isCancelled?: boolean;
    untickAll?: boolean;
    isDeleted?: boolean;
    focusName?: boolean;
    isSaved?: boolean;
};

type ListExpectations = {
    items?: { text: string; done: boolean }[];
    missing?: string[];
    isLocked?: boolean;
    typedItem?: string;
    focusedDelete?: string;
};

type PageExpectations = {
    names?: string[];
    error?: string;
    typedName?: string;
    isNameFocused?: boolean;
};

/**
 * Page object of the checklists, named by title.
 */
class ChecklistsPage {
    /**
     * Adds a list and then its items.
     * @param name - Title of the list.
     * @param items - Texts of its items.
     * @param options - What to expect.
     * @param options.isSaved - False when the app is expected to refuse the name.
     * @example checklistsPage.addList('Packing', ['Passport']);
     */
    addList(name: string, items: string[] = [], { isSaved = true }: { isSaved?: boolean } = {}) {
        cy.get(selectors.name).type(name);
        cy.get(selectors.save).click();
        if (!isSaved) return;

        cy.get(selectors.name).should('have.value', '');
        this.list(name).should('be.visible');
        this.configureList(name, { add: items });
    }

    /**
     * Changes one list.
     * @param name - Title of the list.
     * @param changes - What to change. A change that is left out is not made.
     * @param changes.add - Texts of new items.
     * @param changes.tick - Items to tick.
     * @param changes.untick - Items to untick.
     * @param changes.remove - Items to delete.
     * @param changes.rename - New title, given in the name field above the lists.
     * @param changes.isCancelled - Cancels the new title.
     * @param changes.untickAll - Presses "Untick all".
     * @param changes.isDeleted - Deletes the whole list.
     * @param changes.focusName - Focuses the new list name field.
     * @param changes.isSaved - False when the save is held or refused.
     * @example checklistsPage.configureList('Packing', { add: ['Charger'], tick: ['Charger'] });
     */
    configureList(name: string, changes: ListChanges) {
        const { add = [], tick = [], untick = [], remove = [], rename, isCancelled, isSaved = true } = changes;

        add.forEach((text) => {
            this.list(name).find(selectors.newItem).type(text);
            this.list(name).find(selectors.addItem).click();
            if (!isSaved) return;
            this.list(name).find(selectors.newItem).should('have.value', '');
            this.item(name, text).should('be.visible');
        });
        tick.forEach((text) => this.setDone(name, text, { isDone: true, isSaved }));
        untick.forEach((text) => this.setDone(name, text, { isDone: false, isSaved }));
        remove.forEach((text) => {
            this.pressDelete(text);
            if (isSaved) this.list(name).should('not.contain.text', text);
        });
        if (changes.untickAll) {
            this.list(name).find(selectors.untickAll).click();
            if (isSaved) this.list(name).find(selectors.ticked).should('not.exist');
        }
        if (rename !== undefined) this.renameList(name, rename, { isCancelled, isSaved });
        if (changes.isDeleted) {
            this.pressDelete(name);
            if (isSaved) cy.get(selectors.delete(name)).should('not.exist');
        }
        if (changes.focusName) cy.get(selectors.name).focus();
    }

    /**
     * Deletes an item or a list with the space bar.
     * @param name - Text of an item, or title of a list.
     */
    deleteByKeyboard(name: string) {
        cy.get(selectors.delete(name)).focus();
        cy.press(Cypress.Keyboard.Keys.SPACE);
    }

    /**
     * Checks the page: which lists it holds, what went wrong, and the name field.
     * @param expected - Only what is given is checked.
     * @param expected.names - List titles in order; empty for none.
     * @param expected.error - Part of the message of a failure.
     * @param expected.typedName - What the name field holds.
     * @param expected.isNameFocused - Whether the keyboard is in the name field.
     * @example checklistsPage.checkLists({ names: [] });
     */
    checkLists({ names, error, typedName, isNameFocused }: PageExpectations) {
        switch (names?.length) {
            case undefined:
                break;
            case 0:
                cy.get(selectors.list).should('not.exist');
                cy.get(selectors.empty).should('have.text', 'No checklists yet.');
                break;
            default:
                cy.get(selectors.title).should(($titles) => {
                    expect($titles.toArray().map((title) => title.textContent)).to.deep.equal(names);
                });
        }
        if (error !== undefined) cy.get(selectors.error).should('contain.text', error);
        if (typedName !== undefined) cy.get(selectors.name).should('have.value', typedName);
        if (isNameFocused) cy.get(selectors.name).should('be.focused');
    }

    /**
     * Checks one list, its ticks and progress.
     * @param name - Title of the list.
     * @param expected - Only what is given is checked.
     * @param expected.items - Every item from the top down, and whether it is ticked.
     * @param expected.missing - Texts that the card must not hold.
     * @param expected.isLocked - Whether every control of the list is disabled.
     * @param expected.typedItem - What the field for a new item holds.
     * @param expected.focusedDelete - Item whose delete button has the focus.
     * @example checklistsPage.checkList('Trip', { items: [{ text: 'Passport', done: true }] });
     */
    checkList(name: string, { items, missing, isLocked, typedItem, focusedDelete }: ListExpectations) {
        if (focusedDelete !== undefined) cy.get(selectors.delete(focusedDelete)).should('have.focus');
        if (items) {
            const done = items.filter((item) => item.done).length;
            const width = items.length ? (100 * done) / items.length : 0;

            this.list(name).find(selectors.progress).should('have.text', `${done} of ${items.length} done`);
            this.list(name).find(selectors.bar).should('have.attr', 'style').and('contain', `width: ${width}%`);
            this.list(name)
                .find('li')
                .should(($rows) => {
                    const found = $rows.toArray().map((row) => ({
                        text: row.textContent,
                        done: row.querySelector('input')!.checked,
                    }));
                    expect(found).to.deep.equal(items);
                });
        }
        missing?.forEach((text) => this.list(name).should('not.contain.text', text));
        if (isLocked !== undefined) {
            this.list(name)
                .find(selectors.control)
                .should(($controls) => {
                    expect($controls.filter(selectors.disabled)).to.have.length(isLocked ? $controls.length : 0);
                });
        }
        if (typedItem !== undefined) this.list(name).find(selectors.newItem).should('have.value', typedItem);
    }

    /**
     * Presses the delete button of an item or a list.
     * @param name - Its name.
     */
    private pressDelete(name: string) {
        cy.get(selectors.delete(name))
            .should('be.enabled') // a list that is still saving the change before throws the click away
            .click();
    }

    /**
     * Ticks or unticks an item and waits for the box to follow.
     * @param name - Title of the list.
     * @param text - Text of the item.
     * @param change - What to do.
     * @param change.isDone - Whether it should be ticked afterwards.
     * @param change.isSaved - False to press without waiting for the box.
     */
    private setDone(name: string, text: string, { isDone, isSaved }: { isDone: boolean; isSaved: boolean }) {
        this.item(name, text)
            .find(selectors.checkbox)
            .should(isDone ? 'not.be.checked' : 'be.checked')
            .and('be.enabled') // the list is locked while the change before this one is saved
            .click();
        if (!isSaved) return;
        this.item(name, text)
            .find(selectors.checkbox)
            .should(isDone ? 'be.checked' : 'not.be.checked');
    }

    /**
     * Renames a list, or starts and cancels.
     * @param name - Title of the list.
     * @param title - Title to type.
     * @param finish - How to finish.
     * @param finish.isCancelled - Presses "Cancel".
     * @param finish.isSaved - False to save without waiting for the new title.
     */
    private renameList(name: string, title: string, { isCancelled = false, isSaved = true }) {
        cy.get(selectors.edit(name)).click();
        cy.get(selectors.name).should('have.value', name);
        cy.get(selectors.name).clear();
        if (title) cy.get(selectors.name).type(title);

        if (isCancelled) {
            cy.get(selectors.cancel).click();
            cy.get(selectors.name).should('have.value', '');
        } else {
            cy.get(selectors.save).click();
            if (isSaved) this.list(title).should('be.visible');
        }
    }

    /**
     * Finds the card of a list by its title.
     * @param name - Title of the list.
     * @returns The card.
     */
    private list(name: string) {
        return cy.contains(selectors.title, new RegExp(`^${Cypress._.escapeRegExp(name)}$`)).parents(selectors.list);
    }

    /**
     * Finds one item of a list.
     * @param name - Title of the list.
     * @param text - Text of the item.
     * @returns The row.
     */
    private item(name: string, text: string) {
        return this.list(name).contains(selectors.item, text);
    }
}

export default new ChecklistsPage();
