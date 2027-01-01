import type { WebDriver } from 'selenium-webdriver';
import type { EntryOptions, ProfileForm } from '../../../forms';
import { click, clickWithText, verifyContains, verifyShows, visible, waitGone } from '../../utils/element';
import { ModalPage } from '../modalPage/modalPage';
import selectors from './selectors';

export type ChapterName = 'today' | 'dashboard' | 'schedule' | 'notes' | 'money' | 'journal';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

/**
 * The open book around every section: cover, chapter tabs, journals and currency.
 */
export class BookShell {
    readonly modal: ModalPage;

    /**
     * Binds the book and its menus to a browser.
     * @param driver - The browser.
     */
    constructor(protected readonly driver: WebDriver) {
        this.modal = new ModalPage(driver);
    }

    /**
     * Opens the book with the button of its closed front cover, and waits for Today.
     * @param turn - What to turn.
     * @param turn.open - The cover to open.
     * @example await book.turnBook({ open: 'front' });
     */
    async turnBook({ open }: { open: 'front' }) {
        await click(this.driver, selectors.openCover[open]);
        await waitGone(this.driver, selectors.coverBoard); // it lies over the page until it has swung open
        await visible(this.driver, selectors.tasksCard);
    }

    /**
     * Checks which side of the book is in front of the reader.
     * @param expected - What the book should be like.
     * @param expected.cover - Which closed cover to check.
     * @param expected.cover.front - Whether the closed front cover is shown.
     * @example await book.checkBook({ cover: { front: false } });
     */
    async checkBook({ cover }: { cover: { front: boolean } }) {
        if (cover.front) await visible(this.driver, selectors.closedFront);
        else await waitGone(this.driver, selectors.closedFront);
    }

    /**
     * Turns to a chapter and waits for its tab.
     * @param chapter - Which chapter.
     */
    async goTo(chapter: ChapterName) {
        await click(this.driver, selectors.tab(chapter));
        /**
         * Reads whether the tab is the current one.
         * @returns Its aria-current value.
         */
        const read = async () => (await visible(this.driver, selectors.tab(chapter))).getAttribute('aria-current');

        await verifyShows(this.driver, read, 'page');
    }

    /**
     * Creates a journal from the menu.
     * @param config - The journal, as ModalPage.configureProfile takes it.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await book.addProfile({ name: 'Work Ledger', icon: '💼' });
     */
    async addProfile(config: ProfileForm, { submit = {} }: EntryOptions = {}) {
        await this.openMenu();
        await click(this.driver, selectors.newProfileBtn);
        await this.modal.configureProfile(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Switches journal and currency.
     * @param config - What to change. What is left out stays as it is.
     * @param config.profile - Name of the journal to switch to.
     * @param config.currency - Currency that the book shows amounts in.
     * @example await book.configureSettings({ currency: 'USD' });
     */
    async configureSettings({ profile, currency }: { profile?: string; currency?: CurrencyCode }) {
        if (profile !== undefined) {
            await this.openMenu();
            await clickWithText(this.driver, selectors.profileOption, profile);
            await this.checkProfile({ label: profile });
        }
        if (currency !== undefined) {
            await this.openMenu();
            await click(this.driver, selectors.currency(currency));
            await waitGone(this.driver, selectors.profileMenu);
        }
    }

    /**
     * Checks the journal button and its menu.
     * @param expected - Only what is given is checked.
     * @param expected.label - Name of the open journal.
     * @param expected.menuOpen - Whether the menu is shown.
     * @example await book.checkProfile({ label: 'Personal Journal', menuOpen: false });
     */
    async checkProfile({ label, menuOpen }: { label?: string; menuOpen?: boolean }) {
        if (label !== undefined) await verifyContains(this.driver, selectors.profileTrigger, label);
        if (menuOpen === true) await visible(this.driver, selectors.profileMenu);
        if (menuOpen === false) await waitGone(this.driver, selectors.profileMenu);
    }

    /**
     * Opens the menu of journals and currencies.
     */
    private async openMenu() {
        await click(this.driver, selectors.profileTrigger);
        await visible(this.driver, selectors.profileMenu);
    }
}
