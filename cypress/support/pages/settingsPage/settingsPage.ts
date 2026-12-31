import selectors from './selectors';

export type BookTheme = 'forest' | 'espresso' | 'midnight';
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

/** Theme, currency, and journal profile controls in the header and profile menu. */
class SettingsPage {
    /** Switches the book to the next color theme. */
    clickThemeToggle() {
        cy.get(selectors.themeToggle).click();
    }

    /** Opens the journal profile menu. */
    openProfileMenu() {
        cy.get(selectors.profileTrigger).click();
        cy.get(selectors.profileMenu).should('be.visible');
    }

    /**
     * Switches to another journal profile from the menu.
     * @param id - Id of the profile.
     */
    switchProfile(id: string) {
        this.openProfileMenu();
        cy.get(selectors.profileOption(id)).click();
    }

    /**
     * Selects the display currency used across the book.
     * @param code - Currency to show.
     */
    chooseCurrency(code: CurrencyCode) {
        this.openProfileMenu();
        cy.get(selectors.currencyBtn(code)).click();
    }

    verifyCurrencyNote(text: string) {
        cy.get(selectors.currencyGroup).should('be.visible');
        cy.get(selectors.currencyNote).should('contain.text', text);
    }

    /** Opens the dialog to create a new journal profile. */
    openNewProfileModal() {
        this.openProfileMenu();
        cy.get(selectors.newProfileBtn).click();
    }

    /** Chooses to empty the active journal. The page asks before it does so. */
    clearWorkspaceData() {
        this.openProfileMenu();
        cy.get(selectors.clearWorkspaceBtn).click();
    }

    /**
     * Checks that the chosen theme is active on the page and button label.
     * @param theme - Expected theme.
     * @param label - Its name on the button.
     */
    verifyTheme(theme: BookTheme, label: string) {
        cy.document().its('documentElement').should('have.attr', 'data-theme', theme);
        cy.get(selectors.themeToggle).should('contain.text', label);
    }

    /**
     * Checks the profile button text, menu visibility, or a saved profile entry.
     * @param expected - Text on the button, state of the menu, and an entry to find. Only what is given is checked.
     */
    verifyProfile({ label, menuOpen, optionId }: { label?: string; menuOpen?: boolean; optionId?: string }) {
        if (label !== undefined) cy.get(selectors.profileTrigger).should('contain.text', label);
        if (menuOpen !== undefined) cy.get(selectors.profileMenu).should(menuOpen ? 'be.visible' : 'not.exist');
        if (optionId !== undefined) cy.get(selectors.profileOption(optionId)).should('exist');
    }
}

export default new SettingsPage();
