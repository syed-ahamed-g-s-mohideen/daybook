import selectors from './selectors';

export type ChapterName = 'today' | 'dashboard' | 'schedule' | 'notes' | 'money';

type BookExpectations = {
    mode?: 'pc' | 'tablet' | 'phone';
    cover?: { front?: boolean; back?: boolean };
    ribbon?: { closed?: boolean; spine?: boolean };
    padBack?: string | boolean;
};

type PageExpectations = {
    shown?: string[];
    hidden?: string[];
    error?: string | false;
    isErrorInView?: boolean;
    notice?: string;
    question?: string | false;
    part?: 'loading' | 'failed' | 'ready';
};

type BookTurn = {
    open?: 'front' | 'back' | 'pad';
    board?: 'front' | 'back';
    close?: 'front' | 'back';
    ribbon?: 'closed' | 'spine';
    peel?: 'prev' | 'next';
    flip?: 'left' | 'right';
    bringFront?: boolean;
    rolledPage?: boolean;
    dragShut?: boolean;
};
type KeyboardStep = { focus?: string; keys?: ('DOWN' | 'UP' | 'HOME' | 'END' | 'ESC' | 'SPACE')[]; type?: string };
type VisitOptions = { isDarkDevice?: boolean; isWaiting?: boolean };
type FocusExpectations = { control?: string; tab?: ChapterName; isOnCover?: boolean; text?: string };

/**
 * Names the chapter that an address belongs to.
 * @param path - Address after the "#".
 * @returns Name of the chapter; an unknown address leads to Today.
 */
const chapterOf = (path: string): ChapterName => {
    const [, first] = path.split('/');
    const chapters: Record<string, ChapterName> = {
        dashboard: 'dashboard',
        schedule: 'schedule',
        notes: 'notes',
        money: 'money',
    };
    return chapters[first] ?? 'today';
};

/**
 * The book frame around every section: chapter tabs, covers, bookmark ribbon, and error banner.
 */
class AppPage {
    /**
     * Opens the app at the closed cover or a hash route such as "/notes". The device keeps its setting across reloads.
     * For a route, it waits until the tab of that chapter is the current one.
     * @param path - Hash route such as "/notes", or nothing for the closed cover.
     * @param options - How the device is set and how long to wait.
     * @param options.isDarkDevice - Whether the device asks for dark colors. When it is left out the device asks for
     * light ones, whatever the computer that runs the test is set to.
     * @param options.isWaiting - False to return without waiting for the chapter.
     * @example appPage.visit('/', { isDarkDevice: true });
     */
    visit(path?: string, { isDarkDevice = false, isWaiting = true }: VisitOptions = {}) {
        cy.on('window:before:load', (win) => {
            const ask = win.matchMedia.bind(win);
            /**
             * Answers the question about a dark device, and passes on every other one.
             * @param query - The media query of the page.
             * @returns Whether the query matches.
             */
            win.matchMedia = (query) =>
                query.includes('prefers-color-scheme') ? ({ matches: isDarkDevice } as MediaQueryList) : ask(query);
        });
        cy.visit(path ? `/#${path}` : '/');
        if (path && isWaiting) cy.get(selectors.currentTab(chapterOf(path))).should('exist');
    }

    /**
     * Switches to a chapter using the side tab on desktop or bottom tab on smaller screens.
     * @param name - Chapter to open.
     * @param mode - "pc" for the side tabs, "pad" for the bottom tabs.
     * @param isBookClosed - Clicks the tip of a bottom tab, which is all that a closed book shows of it.
     */
    goTo(name: ChapterName, mode: 'pc' | 'pad' = 'pc', isBookClosed = false) {
        const target = mode === 'pc' ? selectors.pcTab(name) : selectors.padTab(name);
        cy.get(target).click(isBookClosed ? 'bottom' : 'center');
        cy.get(target).should('have.attr', 'aria-current', 'page');
    }

    /**
     * Turns, opens or closes the book, one turn after the other.
     * @param turns - Each names one thing to do.
     * @example appPage.turnBook({ ribbon: 'spine' }, { close: 'front' });
     */
    turnBook(...turns: BookTurn[]) {
        for (const { open, board, close, ribbon, peel, flip, bringFront, rolledPage, dragShut } of turns) {
            if (open === 'pad') cy.get(selectors.padCoverAction).click();
            else if (open !== undefined) cy.get(selectors.coverAction(open)).click();
            if (board !== undefined) cy.get(selectors.cover(board)).find(selectors.coverBoard).click(120, 80);
            if (close !== undefined) cy.get(selectors.closeStrip(close)).click();
            if (ribbon === 'closed') cy.get(selectors.closedRibbon).click();
            if (ribbon === 'spine') cy.get(selectors.spineRibbon).click();
            if (peel !== undefined) cy.get(selectors.peel(peel)).click();
            if (flip !== undefined) cy.get(selectors.padFlip(flip)).click();
            if (bringFront) cy.get(selectors.padBringFront).click();
            if (rolledPage) cy.get(selectors.rolledPage).click();
            if (dragShut) this.dragCoverShut();
        }
    }

    /**
     * Uses the keyboard: moves the focus, presses keys and types, one step after the other.
     * @param steps - Each step does its parts in the order focus, keys, type.
     * @example appPage.useKeyboard({ focus: 'open-task-modal', keys: ['SPACE'] }, { type: 'Water the plants' });
     */
    useKeyboard(...steps: KeyboardStep[]) {
        for (const { focus, keys = [], type } of steps) {
            if (focus !== undefined) cy.get(selectors.control(focus)).focus();
            for (const key of keys) cy.press(Cypress.Keyboard.Keys[key]);
            if (type !== undefined) cy.focused().type(type);
        }
    }

    /**
     * Drags the open front cover to the right until it is shut.
     */
    private dragCoverShut() {
        const pointer = { eventConstructor: 'PointerEvent', button: 0, pointerId: 1, clientY: 300 };

        cy.get(selectors.closeStrip('front')).trigger('pointerdown', { ...pointer, clientX: 40, force: true });
        cy.window().trigger('pointermove', { ...pointer, clientX: 400 });
        cy.window().trigger('pointermove', { ...pointer, clientX: 700 });
        cy.window().trigger('pointerup', { ...pointer, clientX: 700 });
    }

    /**
     * Presses "Reset", and answers the question that the page asks before it replaces anything.
     * @param options - What to answer.
     * @param options.answer - "no" changes nothing.
     * @example appPage.resetData({ answer: 'yes' });
     */
    resetData({ answer }: { answer: 'yes' | 'no' }) {
        cy.get(selectors.resetData).click();
        cy.get(selectors.question).should('contain.text', 'Replace everything in this journal with sample data?');
        cy.get(selectors.answer(answer)).click();
        cy.get(selectors.question).should('not.exist');
    }

    /**
     * Presses "Try again" on the error banner, or on the first list that could not be loaded.
     * @param options - What to retry and what that should lead to.
     * @param options.of - The banner of the page, or a list.
     * @param options.isRecovered - False when the failure is expected to stay.
     * @example appPage.retry({ of: 'part' });
     */
    retry({ of = 'page', isRecovered = true }: { of?: 'page' | 'part'; isRecovered?: boolean } = {}) {
        if (of === 'page') cy.get(selectors.retryLoad).click();
        else cy.get(selectors.retryPart).first().click();

        if (isRecovered) this.checkPage(of === 'page' ? { error: false } : { part: 'ready' });
    }

    /**
     * Checks that the requested chapter tab is active and its page is on screen.
     * @param name - Expected chapter.
     * @param label - Its name as shown on the page.
     * @param mode - "pc" for the open spread, "pad" for the notebook.
     */
    checkChapter(name: ChapterName, label: string, mode: 'pc' | 'pad' = 'pc') {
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
     * Checks how the book itself is shown.
     * @param expected - Only what is given is checked.
     * @param expected.mode - Layout of the book.
     * @param expected.cover - Which closed covers are shown.
     * @param expected.ribbon - Which bookmark ribbons are there.
     * @param expected.padBack - Chapter named on the back of the notebook, true for any, false when the front is up.
     * @example appPage.checkBook({ mode: 'pc', cover: { front: true, back: false } });
     */
    checkBook({ mode, cover, ribbon, padBack }: BookExpectations) {
        if (mode !== undefined) cy.get(selectors.deviceFrame).should('have.attr', 'data-mode', mode);
        for (const which of ['front', 'back'] as const) {
            const isShown = cover?.[which];
            if (isShown !== undefined) cy.get(selectors.cover(which)).should(isShown ? 'be.visible' : 'not.exist');
        }
        if (ribbon?.closed !== undefined) {
            cy.get(selectors.closedRibbon).should(ribbon.closed ? 'exist' : 'not.exist');
        }
        if (ribbon?.spine !== undefined) {
            cy.get(selectors.spineRibbon).should(ribbon.spine ? 'be.visible' : 'not.exist');
        }
        if (padBack === false) cy.get(selectors.padBackBanner).should('not.exist');
        else if (padBack !== undefined) {
            cy.get(selectors.padBackBanner).should('be.visible');
            if (typeof padBack === 'string') cy.get(selectors.padBackBanner).should('contain.text', padBack);
        }
    }

    /**
     * Checks what the page says: texts, messages, questions and lists that are still on their way.
     * @param expected - Only what is given is checked.
     * @param expected.shown - Texts on the open pages.
     * @param expected.hidden - Texts that must not be on them.
     * @param expected.error - Part of the message of a failure, or false when there is none.
     * @param expected.isErrorInView - Whether that message is on the screen, and not scrolled away.
     * @param expected.notice - The line that says what was done.
     * @param expected.question - Question in front of the page, or false when there is none.
     * @param expected.part - State of a list, or "ready" when every list has loaded.
     * @example appPage.checkPage({ error: false, part: 'ready' });
     */
    checkPage({ shown, hidden, error, isErrorInView, notice, question, part }: PageExpectations) {
        shown?.forEach((text) => cy.get(selectors.stage).should('contain.text', text));
        hidden?.forEach((text) => cy.get(selectors.stage).should('not.contain.text', text));
        if (error === false) cy.get(selectors.error).should('not.exist');
        else if (error !== undefined) cy.get(selectors.error).should('contain.text', error);
        if (isErrorInView) {
            cy.get(selectors.error).should(([message]) => {
                const { top, bottom } = message.getBoundingClientRect();
                expect(top).to.be.at.least(0);
                expect(bottom).to.be.at.most(Cypress.config('viewportHeight'));
            });
        }
        if (notice !== undefined) cy.get(selectors.status).should('be.visible').and('have.text', notice);
        if (question === false) cy.get(selectors.question).should('not.exist');
        else if (question !== undefined) {
            cy.get(selectors.question).should('be.visible').and('contain.text', question);
        }
        if (part === 'ready') {
            cy.get(selectors.part('loading')).should('not.exist');
            cy.get(selectors.part('failed')).should('not.exist');
        } else if (part !== undefined) {
            cy.get(selectors.part(part)).should('be.visible');
        }
    }

    /**
     * Checks where the keyboard is.
     * @param expected - Only what is given is checked.
     * @param expected.control - data-test name of the control that has it.
     * @param expected.tab - Chapter whose side tab has it.
     * @param expected.isOnCover - Whether it is on the button that opens the closed book.
     * @param expected.text - Text of whatever has it.
     * @example appPage.checkFocus({ tab: 'notes' });
     */
    checkFocus({ control, tab, isOnCover, text }: FocusExpectations) {
        if (control !== undefined) cy.get(`[data-test="${control}"]`).should('have.focus');
        if (tab !== undefined) cy.get(selectors.pcTab(tab)).should('have.focus');
        if (isOnCover) cy.get(selectors.coverAction('front')).should('have.focus');
        if (text !== undefined) cy.focused().should('have.text', text);
    }
}

export default new AppPage();
