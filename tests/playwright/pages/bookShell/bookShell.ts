import { expect, type Locator, type Page } from '@playwright/test';
import { ModalPage } from '@pw/pages/modalPage/modalPage';
import type { EntryOptions, ProfileForm } from '../../../forms';
import selectors from './selectors';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

/**
 * One thing that is pressed to turn, open or close the book.
 */
export type BookTurn = { open?: 'front'; close?: 'front'; ribbon?: 'closed' | 'spine'; peel?: 'prev' | 'next' };

/**
 * What the header of the book offers.
 */
export type ShellSettings = { theme?: 'next'; isMenuOpen?: boolean; currency?: CurrencyCode; profile?: string };

/**
 * Names the chapter that an address belongs to.
 * @param path - Address after the "#".
 * @returns Name of the chapter; an unknown address leads to Today.
 */
const chapterOf = (path: string) => {
    const [, first] = path.split('/');
    return { dashboard: 'Dashboard', schedule: 'Schedule', notes: 'Notes', money: 'Money' }[first] ?? 'Today';
};

/**
 * Page object of the frame around every section.
 */
export class BookShell {
    readonly selectors: ReturnType<typeof selectors>;
    readonly modal: ModalPage;

    /**
     * Binds the book and its menus to a browser page.
     * @param page - Page that shows the book.
     */
    constructor(protected readonly page: Page) {
        this.selectors = selectors(page);
        this.modal = new ModalPage(page);
    }

    /**
     * Returns the chapter tab of the current viewport.
     * @param name - Chapter label (Today, Dashboard, Schedule, Notes, Money).
     * @returns The tab button.
     */
    chapterTab(name: string): Locator {
        const width = this.page.viewportSize()?.width ?? 1280;

        return width >= 1024 ? this.selectors.pcTab(name) : this.selectors.padTab(name);
    }

    /**
     * Opens an address and waits for its chapter tab.
     * @param path - Address after the "#", such as "/money/accounts".
     * @param options - How long to wait.
     * @param options.isWaiting - False for a page that is looked at while it is still loading.
     * @example await shell.visit('/money/accounts');
     */
    async visit(path = '/', { isWaiting = true }: { isWaiting?: boolean } = {}) {
        await this.page.goto(`./#${path}`);
        if (isWaiting) await this.checkChapter(chapterOf(path));
    }

    /**
     * Opens a chapter by its tab, flipping the pad if needed.
     * @param name - Chapter label.
     */
    async goTo(name: string) {
        const tab = this.chapterTab(name);

        if (!(await tab.isVisible())) await this.selectors.padFlip.click();
        await tab.click();
        if (await this.selectors.padBringFront.isVisible()) await this.selectors.padBringFront.click();
        await this.checkChapter(name);
    }

    /**
     * Turns, opens or closes the book, one turn after the other.
     * @param turns - Each names one thing to press.
     * @example await shell.turnBook({ ribbon: 'spine' }, { close: 'front' });
     */
    async turnBook(...turns: BookTurn[]) {
        for (const { open, close, ribbon, peel } of turns) {
            if (open !== undefined) await this.selectors.openJournalBtn.click();
            if (close !== undefined) await this.selectors.closeFrontStrip.click();
            if (ribbon === 'closed') await this.selectors.closedRibbon.click();
            if (ribbon === 'spine') await this.selectors.spineRibbon.click();
            if (peel === 'prev') await this.selectors.peelPrev.click();
            if (peel === 'next') await this.selectors.peelNext.click();
        }
    }

    /**
     * Checks which covers and bookmark the book shows.
     * @param expected - Only what is given is checked.
     * @param expected.cover - Which closed cover to check.
     * @param expected.cover.front - Whether the closed front cover is shown.
     * @param expected.bookmark - Chapter that the spine ribbon says is bookmarked.
     * @example await shell.checkBook({ cover: { front: false }, bookmark: 'Notes' });
     */
    async checkBook({ cover, bookmark }: { cover?: { front?: boolean }; bookmark?: string }) {
        if (cover?.front !== undefined) {
            await expect(this.selectors.closedCoverFront).toBeVisible({ visible: cover.front });
        }
        if (bookmark !== undefined) {
            await expect(this.selectors.spineRibbon).toHaveAttribute(
                'aria-label',
                new RegExp(`Bookmarked on ${bookmark}`),
            );
        }
    }

    /**
     * Checks which chapter is open.
     * @param name - Chapter name.
     * @example await shell.checkChapter('Notes');
     */
    async checkChapter(name: string) {
        await expect(this.chapterTab(name)).toHaveAttribute('aria-current', 'page');
    }

    /**
     * Checks what the page reports.
     * @param expected - What to check.
     * @param expected.error - Text of the error, or false for none.
     * @example await shell.checkPage({ error: false });
     */
    async checkPage({ error }: { error?: string | false }) {
        if (error === undefined) return;
        if (error === false) await expect(this.selectors.error).toBeHidden();
        else await expect(this.selectors.error).toContainText(error);
    }

    /**
     * Presses "Try again" on the error banner.
     * @param options - What the retry should lead to.
     * @param options.isRecovered - False when the failure is expected to stay.
     */
    async retry({ isRecovered = true }: { isRecovered?: boolean } = {}) {
        await this.selectors.retryLoad.click();
        if (isRecovered) await this.checkPage({ error: false });
    }

    /**
     * Reads a list that can go on over more pages, and turns back to its first page.
     * @param rows - Rows to read on each page.
     * @param key - List that the pager belongs to.
     * @returns The text of every row, in order.
     */
    async readPages(rows: Locator, key: 'money' | 'schedule') {
        const position = this.selectors.listPager(key);
        /**
         * Presses a button of the pager and waits for the next part.
         * @param button - The button.
         */
        const turn = async (button: Locator) => {
            const before = await position.innerText();
            await button.click();
            await expect(position).not.toHaveText(before);
        };
        /**
         * Tells whether the pager can go that way.
         * @param button - The button.
         * @returns True when the button is there and can be pressed.
         */
        const canTurn = async (button: Locator) => (await button.isVisible()) && (await button.isEnabled());
        const texts = await rows.allInnerTexts();

        while (await canTurn(this.selectors.listNext(key))) {
            await turn(this.selectors.listNext(key));
            texts.push(...(await rows.allInnerTexts()));
        }
        while (await canTurn(this.selectors.listPrev(key))) await turn(this.selectors.listPrev(key));
        return texts;
    }

    /**
     * Changes theme, journal menu, currency or journal.
     * @param settings - What to set. A setting that is left out stays as it is.
     * @param settings.theme - "next" turns to the next theme.
     * @param settings.isMenuOpen - Opens or closes the menu.
     * @param settings.currency - Currency that amounts are shown in.
     * @param settings.profile - Name of the journal to switch to.
     * @example await shell.configureSettings({ currency: 'USD' });
     */
    async configureSettings({ theme, isMenuOpen, currency, profile }: ShellSettings) {
        if (theme !== undefined) await this.selectors.themeToggle.click();
        if (isMenuOpen !== undefined) await this.setProfileMenu(isMenuOpen);
        if (currency !== undefined) {
            await this.setProfileMenu(true);
            await this.selectors.currencyButton(currency).click();
            await this.checkProfile({ menuOpen: false });
        }
        if (profile !== undefined) {
            await this.setProfileMenu(true);
            await this.selectors.profileOptionByName(profile).click();
            await this.checkProfile({ label: profile, menuOpen: false });
        }
    }

    /**
     * Creates a journal from the menu.
     * @param config - The journal, as ModalPage.configureProfile takes it.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await shell.addProfile({ name: 'Business', icon: '💼' });
     */
    async addProfile(config: ProfileForm, { submit = {} }: EntryOptions = {}) {
        await this.setProfileMenu(true);
        await this.selectors.newProfileBtn.click();
        await this.modal.configureProfile(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Checks the journal button and its menu.
     * @param expected - Only what is given is checked.
     * @param expected.label - Name of the open journal.
     * @param expected.menuOpen - Whether the menu is shown.
     */
    async checkProfile({ label, menuOpen }: { label?: string; menuOpen?: boolean }) {
        if (label !== undefined) await expect(this.selectors.profileTrigger).toContainText(label);
        if (menuOpen !== undefined) await expect(this.selectors.profileMenu).toBeVisible({ visible: menuOpen });
    }

    /**
     * Chooses to empty the journal, and answers the question that the page asks first.
     * @param options - What to answer.
     * @param options.answer - "no" changes nothing.
     * @param options.journal - Name of the journal that the question should speak of.
     */
    async clearWorkspaceData({ answer, journal = '' }: { answer: 'yes' | 'no'; journal?: string }) {
        await this.setProfileMenu(true);
        await this.selectors.clearWorkspaceBtn.click();
        await this.answerQuestion(`Delete everything in ${journal}`, answer);
    }

    /**
     * Presses "Reset" and answers its question.
     * @param options - What to answer.
     * @param options.answer - "no" changes nothing.
     */
    async resetData({ answer }: { answer: 'yes' | 'no' }) {
        await this.selectors.resetData.click();
        await this.answerQuestion('Replace everything in this journal with sample data?', answer);
    }

    /**
     * Opens or closes the menu of journals and currencies, if it is not so already.
     * @param isOpen - Whether the menu should be shown.
     */
    private async setProfileMenu(isOpen: boolean) {
        if ((await this.selectors.profileMenu.isVisible()) !== isOpen) await this.selectors.profileTrigger.click();
        await this.checkProfile({ menuOpen: isOpen });
    }

    /**
     * Answers the question in front of the page and waits until it is gone.
     * @param text - Words that the question has to hold.
     * @param answer - Which button to press.
     */
    private async answerQuestion(text: string, answer: 'yes' | 'no') {
        await expect(this.selectors.question).toContainText(text);
        await this.selectors.answer(answer).click();
        await expect(this.selectors.question).toBeHidden();
    }
}
