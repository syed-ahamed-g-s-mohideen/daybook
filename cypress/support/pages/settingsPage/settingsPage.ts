import modalPage from '../modalPage/modalPage';
import type { EntryOptions, ProfileForm } from '../../../../tests/forms';
import selectors from './selectors';

export type BookTheme = 'forest' | 'espresso' | 'midnight';
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

/**
 * What the header of the book offers.
 */
type ShellSettings = { theme?: 'next'; isMenuOpen?: boolean; currency?: CurrencyCode; profile?: string };

/**
 * Theme, currency, and journal profile controls in the header and profile menu.
 */
class SettingsPage {
    /**
     * Sets what the header of the book offers: theme, journal menu, currency and journal.
     * @param settings - What to set. A setting that is left out stays as it is.
     * @param settings.theme - "next" turns to the next theme.
     * @param settings.isMenuOpen - Opens the menu of journals and currencies, or closes it with a click beside it.
     * @param settings.currency - Currency that amounts are shown in.
     * @param settings.profile - Name of the journal to switch to.
     * @example settingsPage.configureSettings({ currency: 'USD' });
     */
    configureSettings({ theme, isMenuOpen, currency, profile }: ShellSettings) {
        if (theme !== undefined) cy.get(selectors.themeToggle).click();
        if (isMenuOpen !== undefined) this.setProfileMenu(isMenuOpen);
        if (currency !== undefined) {
            this.setProfileMenu(true);
            cy.get(selectors.currencyBtn(currency)).click();
            this.checkProfile({ menuOpen: false });
        }
        if (profile !== undefined) {
            this.setProfileMenu(true);
            cy.contains(selectors.anyProfileOption, profile).click();
            this.checkProfile({ label: profile, menuOpen: false });
        }
    }

    /**
     * Checks the line that says what a change of currency does.
     * @param text - Expected text.
     */
    checkCurrencyNote(text: string) {
        cy.get(selectors.currencyGroup).should('be.visible');
        cy.get(selectors.currencyNote).should('contain.text', text);
    }

    /**
     * Creates a journal from the menu.
     * @param config - The journal, as ModalPage.configureProfile takes it.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example settingsPage.addProfile({ name: 'Business', icon: '💼' });
     */
    addProfile(config: ProfileForm, { submit = {} }: EntryOptions = {}) {
        this.setProfileMenu(true);
        cy.get(selectors.newProfileBtn).click();
        modalPage.configureProfile(config);
        if (submit) modalPage.submit(submit);
    }

    /**
     * Chooses to empty the journal, and answers the question that the page asks first.
     * @param options - What to answer.
     * @param options.answer - "no" changes nothing.
     * @param options.journal - Name of the journal that the question should speak of.
     * @example settingsPage.clearWorkspaceData({ answer: 'yes' });
     */
    clearWorkspaceData({ answer, journal = '' }: { answer: 'yes' | 'no'; journal?: string }) {
        this.setProfileMenu(true);
        cy.get(selectors.clearWorkspaceBtn).click();
        cy.get(selectors.question).should('contain.text', `Delete everything in ${journal}`);
        cy.get(selectors.answer(answer)).click();
        cy.get(selectors.question).should('not.exist');
    }

    /**
     * Opens the menu of journals and currencies, or closes it with a click beside it, if it is not so already.
     * @param isOpen - Whether the menu should be shown.
     */
    private setProfileMenu(isOpen: boolean) {
        cy.get(selectors.profileTrigger).then(([trigger]) => {
            const isShown = trigger.ownerDocument.querySelector(selectors.profileMenu) !== null;
            if (isShown === isOpen) return;
            if (isOpen) cy.wrap(trigger).click();
            else cy.get(selectors.stage).click('topLeft');
        });
        this.checkProfile({ menuOpen: isOpen });
    }

    /**
     * Checks that the chosen theme is active on the page and button label.
     * @param theme - Expected theme.
     * @param label - Its name on the button.
     */
    checkTheme(theme: BookTheme, label: string) {
        cy.document().its('documentElement').should('have.attr', 'data-theme', theme);
        cy.get(selectors.themeToggle).should('contain.text', label);
    }

    /**
     * Checks the profile button text, menu visibility, or a saved profile entry.
     * @param expected - Only what is given is checked.
     * @param expected.label - Name of the active journal on the button.
     * @param expected.menuOpen - Whether the menu is shown.
     * @param expected.optionIds - Ids of journals that the menu offers.
     * @example settingsPage.checkProfile({ optionIds: ['journal'] });
     */
    checkProfile({ label, menuOpen, optionIds }: { label?: string; menuOpen?: boolean; optionIds?: string[] }) {
        if (label !== undefined) cy.get(selectors.profileTrigger).should('contain.text', label);
        if (menuOpen !== undefined) cy.get(selectors.profileMenu).should(menuOpen ? 'be.visible' : 'not.exist');
        optionIds?.forEach((id) => cy.get(selectors.profileOption(id)).should('exist'));
    }
}

export default new SettingsPage();
