import { expect, type Locator, type Page } from '@playwright/test';
import { ModalPage } from '@pw/pages/modalPage/modalPage';
import type { EntryOptions, ProfileForm } from '../../../forms';
import selectors from './selectors';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

/**
 * One thing that is done to turn, open or close the book.
 */
export type BookTurn = {
    open?: 'front';
    close?: 'front';
    ribbon?: 'closed' | 'spine';
    peel?: 'prev' | 'next';
    spreads?: number;
    padPages?: number;
};

/**
 * What the book shows.
 */
export type BookExpected = {
    cover?: { front?: boolean };
    bookmark?: string;
    hangs?: 'laid' | 'before' | 'after' | 'loose';
    curved?: string;
    pages?: string;
    blankPage?: boolean;
    goesOn?: boolean;
    leftTabs?: string[];
    rightTabs?: string[];
    joinedTabs?: string[];
};

/**
 * What the notebook shows around its page.
 */
export type PadExpected = { openTab?: string; bottomTabs?: string[]; heading?: string; edges?: number };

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
    const names = { dashboard: 'Dashboard', schedule: 'Schedule', notes: 'Notes', money: 'Money', journal: 'Journal' };
    return names[first as keyof typeof names] ?? 'Today';
};

/**
 * Matches each tab by the name of its chapter.
 * @param names - Chapter names, in order.
 * @returns One pattern for each.
 */
const asTexts = (names: string[]) => names.map((name) => new RegExp(name));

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
     * @param name - Chapter label (Today, Dashboard, Schedule, Notes, Money, Journal).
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
     * A page of the notebook holds one half of what a spread of a computer shows, and what runs over from it. Where
     * what is wanted is not on the open page, looks back to where the chapter starts and then on through it.
     * @param target - What is wanted.
     */
    async reveal(target: Locator) {
        // A computer shows both halves.
        if ((this.page.viewportSize()?.width ?? 1280) >= 1024) return;
        const live = this.page.locator('#pad-live');
        await expect(this.page.locator('#pad-live, [data-test^="closed-cover-"]').first()).toBeVisible();
        if (!(await live.count())) return;
        await expect(live.getByTestId('part-loading')).toHaveCount(0);

        /**
         * Waits a moment for what is wanted.
         * @returns True once it is in sight.
         */
        const isSeen = () =>
            target
                .first()
                .waitFor({ state: 'visible', timeout: 700 })
                .then(
                    () => true,
                    () => false,
                );
        if (await isSeen()) return;

        // The front of the pad turns by its corners, its back by the arrows of its banner.
        const isBack = await this.selectors.padBackBanner.isVisible();
        const corners = isBack ? ['pad-back-prev', 'pad-back-next'] : ['peel-prev', 'peel-next'];
        /**
         * Turns one page.
         * @param corner - What turns it.
         */
        const turn = async (corner: string) => {
            const number = await live.innerText();

            await this.page.locator(`[data-test="${corner}"]`).click();
            await expect(live).not.toHaveText(number, { useInnerText: true });
        };
        /**
         * Whether the chapter begins with the open page.
         * @returns True on its first page.
         */
        const isStart = async () =>
            isBack
                ? await this.page.getByTestId('pad-back-prev').isDisabled()
                : (await live.getAttribute('data-half')) === 'left';

        for (let turns = 0; turns < 6 && !(await isStart()); turns += 1) {
            await turn(corners[0]);
            if (await isSeen()) return;
        }
        /**
         * Whether the book ends with the open page, past which there is only its cover.
         * @returns True on its last page.
         */
        const isEnd = async () => {
            if (isBack) return this.page.getByTestId('pad-back-next').isDisabled();
            const [, open, pages] = /(\d+) of (\d+)/.exec(await live.getByTestId('page-number').innerText())!;
            return open === pages;
        };

        for (let turns = 0; turns < 8 && !(await isEnd()); turns += 1) {
            await turn(corners[1]);
            if (await isSeen()) return;
        }
    }

    /**
     * Opens a chapter by its tab, flipping the pad if needed.
     * @param name - Chapter label.
     */
    async goTo(name: string) {
        const tab = this.chapterTab(name);
        // The tabs are looked for once the book is there.
        await expect(this.page.locator('#pad-live, #pc-shell, [data-test^="closed-cover-"]').first()).toBeVisible();

        if (!(await tab.isVisible())) await this.selectors.padFlip.click();
        await tab.click();
        if (await this.selectors.padBringFront.isVisible()) await this.selectors.padBringFront.click();
        await this.checkChapter(name);
    }

    /**
     * Turns, opens or closes the book, one turn after the other.
     * @param turns - Each names one thing to do. `spreads` turns that many spreads of a computer, or pages of the
     * notebook, by the corners, back when negative, and waits for each. `padPages` does that on the notebook only.
     * @example await shell.turnBook({ ribbon: 'spine' }, { close: 'front' });
     */
    async turnBook(...turns: BookTurn[]) {
        for (const { open, close, ribbon, peel, spreads, padPages } of turns) {
            if (open !== undefined) await this.selectors.openJournalBtn.click();
            if (close !== undefined) await this.selectors.closeFrontStrip.click();
            if (ribbon === 'closed') await this.selectors.closedRibbon.click();
            if (ribbon === 'spine') await this.selectors.spineRibbon.click();
            if (peel === 'prev') await this.selectors.peelPrev.click();
            if (peel === 'next') await this.selectors.peelNext.click();
            if (spreads !== undefined) await this.turnSpreads(spreads);
            if (padPages !== undefined) await this.turnSpreads(padPages, { isPadOnly: true });
        }
    }

    /**
     * Checks the covers, the bookmark and the open pages of the book.
     * @param expected - Only what is given is checked.
     * @param expected.cover - Which closed cover to check.
     * @param expected.cover.front - Whether the closed front cover is shown.
     * @param expected.bookmark - Chapter that the spine ribbon says is bookmarked.
     * @param expected.hangs - How the ribbon hangs: down the marked page, or from the foot towards it.
     * @param expected.pages - Page numbers, such as 'p. 3-4 of 50'.
     * @param expected.curved - Test name of rows whose writing and rules must follow the curve of the page.
     * @param expected.blankPage - Whether the right page is left blank.
     * @param expected.goesOn - Whether a list is ruled off to go on over the leaf.
     * @param expected.leftTabs - Chapters with a tab on the left.
     * @param expected.rightTabs - Chapters with a tab on the right.
     * @param expected.joinedTabs - Chapters whose tab is part of a page in sight.
     * @example await shell.checkBook({ cover: { front: false }, bookmark: 'Notes' });
     */
    async checkBook({ cover, bookmark, hangs, curved, ...open }: BookExpected) {
        if (cover?.front !== undefined) {
            await expect(this.selectors.closedCoverFront).toBeVisible({ visible: cover.front });
        }
        if (bookmark !== undefined) {
            await expect(this.selectors.spineRibbon).toHaveAttribute(
                'aria-label',
                new RegExp(`Bookmarked on ${bookmark}`),
            );
        }
        if (hangs !== undefined) await expect(this.selectors.spineRibbon).toHaveAttribute('data-place', hangs);
        if (curved !== undefined) {
            const rows = this.page.locator(`#pc-shell section [data-test="${curved}"]`);
            await expect(rows.first()).toHaveAttribute('data-ruled', '');
            await expect
                .poll(() => rows.evaluateAll((found) => found.filter((row) => !row.querySelector('[data-draped]'))))
                .toHaveLength(0);
        }
        await this.checkSpread(open);
    }

    /**
     * Checks the tabs, the heading and the page edges of the notebook.
     * @param expected - Only what is given is checked.
     * @param expected.openTab - Chapter whose tab at the foot is marked as the open one.
     * @param expected.bottomTabs - Chapters with a tab in sight at the foot.
     * @param expected.heading - Heading on the open page.
     * @param expected.edges - Page edges that show below the page.
     * @example await shell.checkPad({ openTab: 'Schedule', bottomTabs: ['Schedule', 'Notes', 'Money', 'Journal'] });
     */
    async checkPad({ openTab, bottomTabs, heading, edges }: PadExpected) {
        const { padOpenTab, padBottomTabs, padShell } = this.selectors;

        if (openTab !== undefined) await expect(padOpenTab).toHaveText(new RegExp(openTab));
        if (bottomTabs !== undefined) {
            await expect(padBottomTabs.filter({ visible: true })).toHaveText(asTexts(bottomTabs));
        }
        if (heading !== undefined) {
            await expect(this.selectors.padPage.getByRole('heading', { name: heading })).toBeVisible();
        }
        if (edges !== undefined) await expect(padShell).toHaveAttribute('data-edges', String(edges));
    }

    /**
     * Checks that the notebook lies still: neither the window nor the open page has scrolled, or could.
     * @example await shell.checkStill();
     */
    async checkStill() {
        await expect
            .poll(() =>
                this.page.evaluate(() => {
                    const open = document.querySelector('#pad-live');
                    const { scrollHeight, clientHeight } = document.documentElement;

                    return {
                        windowAt: Math.round(window.scrollY),
                        windowCanGo: scrollHeight - clientHeight,
                        pageAt: open ? open.scrollTop : 0,
                        pageScrolls: open ? getComputedStyle(open).overflowY : 'hidden',
                    };
                }),
            )
            .toEqual({ windowAt: 0, windowCanGo: 0, pageAt: 0, pageScrolls: 'hidden' });
    }

    /**
     * Checks which chapter is open.
     * @param name - Chapter name.
     * @example await shell.checkChapter('Notes');
     */
    async checkChapter(name: string) {
        // A page of the notebook says its chapter: the tab goes over to the back with the chapter's first page.
        if ((this.page.viewportSize()?.width ?? 1280) < 1024) {
            await expect(this.page.locator('#pad-live')).toHaveAttribute('data-chapter', name);
            return;
        }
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
            const before = (await position.getAttribute('data-page'))!;
            await button.click();
            await expect(position).not.toHaveAttribute('data-page', before);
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
     * Turns the open book by its corners, once the lists have loaded, and waits for each page to change.
     * @param count - How many spreads or pages, back when negative.
     * @param options - Which book.
     * @param options.isPadOnly - Leaves the book of a computer as it is.
     */
    private async turnSpreads(count: number, { isPadOnly = false }: { isPadOnly?: boolean } = {}) {
        const isPad = (this.page.viewportSize()?.width ?? 1280) < 1024;

        if (isPadOnly && !isPad) return;

        const shown = isPad ? this.selectors.padPage : this.selectors.spreadNumber;
        const corner = count < 0 ? this.selectors.peelPrev : this.selectors.peelNext;

        // A list that is still loading has one page only, so the book would turn past it.
        await expect(this.selectors.loadingList).toHaveCount(0);
        for (let turn = 0; turn < Math.abs(count); turn += 1) {
            const before = await shown.innerText();

            await corner.click();
            await expect(shown).not.toHaveText(before, { useInnerText: true });
        }
    }

    /**
     * Checks the open pages of the book of a computer.
     * @param expected - Only what is given is checked.
     * @param expected.pages - Page numbers.
     * @param expected.blankPage - Whether the right page is left blank.
     * @param expected.goesOn - Whether a list is ruled off.
     * @param expected.leftTabs - Chapters with a tab on the left.
     * @param expected.rightTabs - Chapters with a tab on the right.
     * @param expected.joinedTabs - Chapters whose tab is part of a page.
     */
    private async checkSpread({ pages, blankPage, goesOn, leftTabs, rightTabs, joinedTabs }: BookExpected) {
        const { spreadNumber, ruledList, sideTabs } = this.selectors;

        if (pages !== undefined) await expect(spreadNumber).toHaveText(pages);
        if (blankPage !== undefined) await expect(this.selectors.blankPage).toHaveCount(Number(blankPage));
        if (goesOn !== undefined) await expect.poll(async () => (await ruledList.count()) > 0).toBe(goesOn);
        if (leftTabs !== undefined) await expect(sideTabs('left')).toHaveText(asTexts(leftTabs));
        if (rightTabs !== undefined) await expect(sideTabs('right')).toHaveText(asTexts(rightTabs));
        if (joinedTabs !== undefined) await expect(this.selectors.joinedTabs).toHaveText(asTexts(joinedTabs));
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
