import type { WebDriver } from 'selenium-webdriver';
import type { EntryOptions, ProfileForm } from '../../../forms';
import {
    attributesOf,
    click,
    clickWithText,
    verifyContains,
    verifyShows,
    visible,
    waitGone,
} from '../../utils/element';
import { ModalPage } from '../modalPage/modalPage';
import selectors from './selectors';

export type ChapterName = 'today' | 'dashboard' | 'schedule' | 'notes' | 'money' | 'journal';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

/**
 * One thing done to the book: open its cover, turn by a corner, or press the tab at the top of the notebook.
 */
type Turn = { open?: 'front'; peel?: 'prev' | 'next'; topTab?: boolean };

/**
 * What the notebook shows around its page.
 */
type PadExpected = { topTab?: ChapterName | false; bottomTabs?: ChapterName[]; heading?: string };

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
     * Opens the cover, or turns the notebook.
     * @param turn - What to turn.
     * @param turn.open - The cover to open; Today is waited for.
     * @param turn.peel - The corner to turn by.
     * @param turn.topTab - Presses the tab at the top of the notebook.
     * @example await book.turnBook({ open: 'front' });
     */
    async turnBook({ open, peel, topTab }: Turn) {
        if (open !== undefined) {
            await click(this.driver, selectors.openCover[open]);
            await waitGone(this.driver, selectors.coverBoard); // it lies over the page until it has swung open
            await visible(this.driver, selectors.tasksCard);
        }
        if (peel !== undefined) await click(this.driver, selectors.peel(peel));
        if (topTab) await click(this.driver, selectors.padTopTab);
    }

    /**
     * Checks the tabs and the heading of the notebook.
     * @param expected - Only what is given is checked.
     * @param expected.topTab - Chapter whose tab stands at the top, or false for none.
     * @param expected.bottomTabs - Chapters with a tab at the foot.
     * @param expected.heading - Heading on the open page.
     * @example await book.checkPad({ topTab: 'schedule', bottomTabs: ['notes', 'money', 'journal'] });
     */
    async checkPad({ topTab, bottomTabs, heading }: PadExpected) {
        switch (topTab) {
            case undefined:
                break;
            case false:
                await waitGone(this.driver, selectors.padTopTab);
                break;
            default:
                await verifyShows(this.driver, () => attributesOf(this.driver, selectors.padTopTab, 'data-test'), [
                    `pad-tab-${topTab}`,
                ]);
        }
        if (bottomTabs !== undefined) {
            await verifyShows(
                this.driver,
                () => attributesOf(this.driver, selectors.padBottomTabs, 'data-test'),
                bottomTabs.map((name) => `pad-tab-${name}`),
            );
        }
        if (heading !== undefined) await verifyContains(this.driver, selectors.padPage, heading);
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
     * @param mode - "pc" for the side tabs, "pad" for the tabs of the notebook.
     */
    async goTo(chapter: ChapterName, mode: 'pc' | 'pad' = 'pc') {
        const tab = mode === 'pc' ? selectors.tab(chapter) : selectors.padTab(chapter);

        await click(this.driver, tab);
        /**
         * Reads whether the tab is the current one.
         * @returns Its aria-current value.
         */
        const read = async () => (await visible(this.driver, tab)).getAttribute('aria-current');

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
