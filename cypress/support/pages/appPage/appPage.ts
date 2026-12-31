import selectors from './selectors';

export type ChapterName = 'today' | 'dashboard' | 'schedule' | 'notes' | 'money';

/** The book frame around every section: chapter tabs, covers, bookmark ribbon, and error banner. */
class AppPage {
    /**
     * Opens the app at the closed cover or a hash route such as "/notes".
     * @param path - Hash route such as "/notes", or nothing for the closed cover.
     */
    visit(path?: string) {
        cy.visit(path ? `/#${path}` : '/');
    }

    /**
     * Switches to a chapter using the side tab on desktop or bottom tab on smaller screens.
     * @param name - Chapter to open.
     * @param mode - "pc" for the side tabs, "pad" for the bottom tabs.
     * @param force - Clicks even while a page is turning over the tab.
     */
    goTo(name: ChapterName, mode: 'pc' | 'pad' = 'pc', force = false) {
        const target = mode === 'pc' ? selectors.pcTab(name) : selectors.padTab(name);
        cy.get(target).click(force ? { force: true } : undefined);
    }

    /**
     * Clicks the closed front or back cover to open the book.
     * @param which - Cover that is on top.
     */
    openCover(which: 'front' | 'back') {
        cy.get(selectors.cover(which)).find(selectors.coverBoard).click(120, 80);
    }

    /**
     * Clicks the main action button on a closed desktop or mobile cover.
     * @param which - Cover that holds the button, or "pad" for the closed notebook.
     */
    clickCoverAction(which: 'front' | 'back' | 'pad') {
        const target = which === 'pad' ? selectors.padCoverAction : selectors.coverAction(which);
        cy.get(target).click();
    }

    /**
     * Closes the open desktop book toward its front or back cover.
     * @param which - Cover to close the book to.
     */
    closeCover(which: 'front' | 'back') {
        cy.get(selectors.closeStrip(which)).click({ force: true });
    }

    /**
     * Turns one step backward or forward using the page corner control.
     * @param dir - Direction to turn.
     */
    turnByPeel(dir: 'prev' | 'next') {
        cy.get(selectors.peel(dir)).click({ force: true });
    }

    /**
     * Presses the space bar on a page corner, as someone without a mouse does.
     * @param dir - Direction to turn.
     */
    pressPeel(dir: 'prev' | 'next') {
        cy.get(selectors.peel(dir)).focus();
        cy.press(Cypress.Keyboard.Keys.SPACE);
    }

    /** Checks that the message of a failure is on the screen, and not scrolled away. */
    verifyErrorInView() {
        cy.get(selectors.error).should(([message]) => {
            const { top, bottom } = message.getBoundingClientRect();
            expect(top).to.be.at.least(0);
            expect(bottom).to.be.at.most(Cypress.config('viewportHeight'));
        });
    }

    pressEnter() {
        cy.press(Cypress.Keyboard.Keys.ENTER);
    /** Presses the button that has the focus. Cypress sends Enter without a click, so this is the space bar. */
    pressButton() {
        cy.press(Cypress.Keyboard.Keys.SPACE);
    }

    /**
     * Presses a key where the focus is.
     * @param key - Name of the key.
     */
    pressKey(key: 'DOWN' | 'UP' | 'HOME' | 'END' | 'ESC') {
        cy.press(Cypress.Keyboard.Keys[key]);
    }

    /**
     * Puts the focus on a control, as Tab does.
     * @param test - Its data-test name.
     */
    focusOn(test: string) {
        cy.get(`[data-test="${test}"]`).focus();
    }

    /**
     * Checks which control has the focus.
     * @param test - Its data-test name.
     */
    verifyFocusOn(test: string) {
        cy.get(`[data-test="${test}"]`).should('have.focus');
    }

    typeText(text: string) {
        cy.focused().type(text);
    }

    verifyFocusedText(text: string) {
        cy.focused().should('have.text', text);
    }

    /**
     * Opens Today on a device that is set to dark.
     */
    visitOnDarkDevice() {
        cy.visit('/#/', {
            onBeforeLoad: (win) => {
                const ask = win.matchMedia.bind(win);
                win.matchMedia = (query) =>
                    query.includes('prefers-color-scheme') ? ({ matches: true } as MediaQueryList) : ask(query);
            },
        });
    }

    /**
     * Checks that the keyboard is on the tab of a chapter.
     * @param chapter - Name of the tab.
     */
    verifyTabHasFocus(chapter: string) {
        cy.get(`[data-test="pc-tab-${chapter}"]`).should('have.focus');
    }

    /** Checks that the keyboard is on the button that opens the closed book. */
    verifyCoverHasFocus() {
        cy.get(selectors.coverAction('front')).should('have.focus');
    }

    /** Drags the left edge of the open desktop book to the right until its front cover has closed. */
    dragCoverShut() {
        const pointer = { eventConstructor: 'PointerEvent', button: 0, pointerId: 1, clientY: 300 };
        cy.get(selectors.closeStrip('front')).trigger('pointerdown', { ...pointer, clientX: 40, force: true });
        cy.window().trigger('pointermove', { ...pointer, clientX: 400 });
        cy.window().trigger('pointermove', { ...pointer, clientX: 700 });
        cy.window().trigger('pointerup', { ...pointer, clientX: 700 });
    }

    /** Pulls the last rolled page of the notebook down again by its top edge. */
    clickRolledPage() {
        cy.get(selectors.rolledPage).click({ force: true });
    }

    /**
     * Flips the smaller-screen notebook over using its left or right edge.
     * @param side - Edge to flip it by.
     */
    flipPad(side: 'left' | 'right') {
        cy.get(selectors.padFlip(side)).click({ force: true });
    }

    /** Brings the currently viewed page on the back of the notebook back to the front. */
    bringPadPageFront() {
        cy.get(selectors.padBringFront).click();
    }

    /**
     * Clicks the bookmark ribbon on the closed cover or along the open spine.
     * @param where - Ribbon on the closed cover, or along the spine of the open book.
     */
    clickRibbon(where: 'closed' | 'spine') {
        cy.get(where === 'closed' ? selectors.closedRibbon : selectors.spineRibbon).click();
    }

    /**
     * Answers the question that stands in front of the page.
     * @param which - "no" changes nothing.
     */
    answerQuestion(which: 'yes' | 'no') {
        cy.get(selectors.answer(which)).click();
    }

    /** Clicks the reset button in the header. It asks before it replaces anything. */
    clickReset() {
        cy.get(selectors.resetData).click();
    }

    /** Clicks the retry button inside the error message banner. */
    clickRetry() {
        cy.get(selectors.retryLoad).click();
    }

    /** Clicks the blank desk area outside the book to close open menus. */
    clickStageOutside() {
        cy.get(selectors.stage).click('topLeft', { force: true });
    }

    /**
     * Checks whether the book is shown as desktop spread, tablet, or phone.
     * @param mode - Expected layout.
     */
    verifyMode(mode: 'pc' | 'tablet' | 'phone') {
        cy.get(selectors.deviceFrame).should('have.attr', 'data-mode', mode);
    }

    /**
     * Checks that the requested chapter tab is active and its page is on screen.
     * @param name - Expected chapter.
     * @param label - Its name as shown on the page.
     * @param mode - "pc" for the open spread, "pad" for the notebook.
     */
    verifyChapter(name: ChapterName, label: string, mode: 'pc' | 'pad' = 'pc') {
        const tab = mode === 'pc' ? selectors.pcTab(name) : selectors.padTab(name);
        const current = mode === 'pc' ? selectors.currentPcTab : selectors.currentPadTab;
        cy.get(tab).should('have.attr', 'aria-current', 'page');
        cy.get(current).should('have.length', 1);
        if (mode === 'pc') {
            cy.get(selectors.pcLeft).should('have.attr', 'aria-label', `${label} left page`);
        } else {
            cy.get(selectors.padLive).should('be.visible').and('contain.text', label);
        }
    }

    /**
     * Checks whether the front or back closed cover is shown.
     * @param which - Cover to look for.
     * @param visible - Whether it should be there.
     */
    verifyCover(which: 'front' | 'back', visible = true) {
        cy.get(selectors.cover(which)).should(visible ? 'be.visible' : 'not.exist');
    }

    /**
     * Checks whether the back-of-notebook banner is shown, optionally with its chapter label.
     * @param visible - Whether the banner should be there.
     * @param label - Chapter named in the banner.
     */
    verifyPadBack(visible = true, label?: string) {
        cy.get(selectors.padBackBanner).should(visible ? 'be.visible' : 'not.exist');
        if (visible && label) cy.get(selectors.padBackBanner).should('contain.text', label);
    }

    /**
     * Checks whether the closed or spine bookmark ribbon is present.
     * @param where - Ribbon to look for.
     * @param visible - Whether it should be there.
     */
    verifyRibbon(where: 'closed' | 'spine', visible = true) {
        const target = where === 'closed' ? selectors.closedRibbon : selectors.spineRibbon;
        cy.get(target).should(visible ? (where === 'spine' ? 'be.visible' : 'exist') : 'not.exist');
    }

    /** Clicks the retry button in a list that could not be loaded. */
    retryPart() {
        cy.get(selectors.retryPart).first().click();
    }

    /**
     * Checks that a list says it is loading or could not be loaded.
     * @param state - Expected state, or "ready" when every list has loaded.
     */
    verifyPart(state: 'loading' | 'failed' | 'ready') {
        if (state === 'ready') {
            cy.get(selectors.part('loading')).should('not.exist');
            cy.get(selectors.part('failed')).should('not.exist');
        } else {
            cy.get(selectors.part(state)).should('be.visible');
        }
    }

    /**
     * Checks a text anywhere on the open pages.
     * @param text - Text to look for.
     * @param isShown - Whether it should be there.
     */
    verifyText(text: string, isShown: boolean) {
        cy.get(selectors.stage).should(isShown ? 'contain.text' : 'not.contain.text', text);
    }

    /**
     * Checks the question that stands in front of the page.
     * @param text - Expected question, or nothing when none should show.
     */
    verifyQuestion(text?: string) {
        if (text) {
            cy.get(selectors.question).should('be.visible').and('contain.text', text);
        } else {
            cy.get(selectors.question).should('not.exist');
        }
    }

    /**
     * Checks the line that says what was done.
     * @param text - Expected text.
     */
    verifyNotice(text: string) {
        cy.get(selectors.status).should('be.visible').and('have.text', text);
    }

    /**
     * Checks that an error banner shows the expected message, or that no error is shown.
     * @param message - Part of the expected message, or nothing when no error should show.
     */
    verifyError(message?: string) {
        if (message) {
            cy.get(selectors.error).should('contain.text', message);
        } else {
            cy.get(selectors.error).should('not.exist');
        }
    }
}

export default new AppPage();
