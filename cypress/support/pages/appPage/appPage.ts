import selectors from './selectors';

export type ChapterName = 'today' | 'dashboard' | 'schedule' | 'notes' | 'money' | 'journal';

type SpreadExpectations = {
    pages?: string;
    blankPage?: boolean;
    goesOn?: boolean;
    leftTabs?: ChapterName[];
    rightTabs?: ChapterName[];
    joinedTabs?: ChapterName[];
};

type BookExpectations = SpreadExpectations & {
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
    drag?: CornerDrag;
    spreads?: number;
    pager?: { list: string; dir: 'prev' | 'next' };
    section?: string;
};
type PadExpectations = {
    openTab?: ChapterName;
    bottomTabs?: ChapterName[];
    heading?: string;
    edges?: number;
    height?: number;
    isWhole?: boolean;
};
type CornerDrag = { corner: 'prev' | 'next'; reach: number; restMs: number | 'flick' };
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
        journal: 'journal',
    };
    return chapters[first] ?? 'today';
};

/**
 * Checks which tabs the open book holds, in order.
 * @param selector - Tabs to look for within the book.
 * @param names - Their chapters.
 */
function checkTabs(selector: string, names: ChapterName[]) {
    cy.get(selectors.pcShell).should(($shell) => {
        const found = $shell.find(selector).toArray();
        expect(found.map((tab) => tab.getAttribute('data-test'))).to.deep.equal(names.map((name) => `pc-tab-${name}`));
    });
}

/**
 * Page object of the frame around every section.
 */
class AppPage {
    /**
     * Opens the app at the cover or a hash route.
     * @param path - Hash route such as "/notes", or nothing for the closed cover.
     * @param options - How the device is set and how long to wait.
     * @param options.isDarkDevice - Device prefers dark colors; light by default.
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
        if (path && isWaiting) {
            // A page of the notebook says its chapter: its tab goes over to the back with the chapter's first page.
            const chapter = chapterOf(path);
            const label = `${chapter[0].toUpperCase()}${chapter.slice(1)}`;
            cy.get(`${selectors.currentTab(chapter)}, #pad-live[data-chapter="${label}"]`).should('exist');
        }
    }

    /**
     * Switches chapter by its side or bottom tab.
     * @param name - Chapter to open.
     * @param mode - "pc" for the side tabs, "pad" for the bottom tabs.
     * @param isBookClosed - Clicks the tip of the tab, as a closed book shows.
     */
    goTo(name: ChapterName, mode: 'pc' | 'pad' = 'pc', isBookClosed = false) {
        const target = mode === 'pc' ? selectors.pcTab(name) : selectors.padTab(name);
        cy.get(target).click(isBookClosed ? 'bottom' : 'center');
        cy.get(target).should('have.attr', 'aria-current', 'page');
    }

    /**
     * Turns, opens or closes the book, one turn after the other.
     * @param turns - Each names one thing to do. `spreads` turns that many spreads of a computer, or pages of the
     * notebook, by the corners, back when negative, and waits for each. `pager` presses the arrow of a list that
     * has one, `section` the tab of a part of the chapter.
     * @example appPage.turnBook({ ribbon: 'spine' }, { close: 'front' });
     */
    turnBook(...turns: BookTurn[]) {
        for (const turn of turns) {
            const { open, board, close, ribbon, peel, flip, bringFront, rolledPage, dragShut, drag, spreads } = turn;
            const { pager, section } = turn;

            if (open !== undefined)
                cy.get(open === 'pad' ? selectors.padCoverAction : selectors.coverAction(open)).click();
            if (board !== undefined) cy.get(selectors.cover(board)).find(selectors.coverBoard).click(120, 80);
            if (close !== undefined) cy.get(selectors.closeStrip(close)).click();
            if (ribbon === 'closed') cy.get(selectors.closedRibbon).click();
            if (ribbon === 'spine') cy.get(selectors.spineRibbon).click();
            if (peel !== undefined) cy.get(selectors.peel(peel)).click();
            if (flip !== undefined) cy.get(selectors.padFlip(flip)).click();
            if (bringFront) cy.get(selectors.padBringFront).click();
            if (rolledPage) cy.get(selectors.rolledPage).click();
            if (dragShut) this.dragCoverShut();
            if (drag !== undefined) this.dragCorner(drag);
            if (spreads !== undefined) this.turnSpreads(spreads);
            if (pager !== undefined) {
                // Scrolled to the middle, so that the rolled page at the top does not lie over the arrow.
                cy.get(selectors.pagerArrow(pager.list, pager.dir)).click({ scrollBehavior: 'center' });
            }
            if (section !== undefined) cy.get(selectors.sectionTab(section)).click({ scrollBehavior: 'center' });
        }
    }

    /**
     * Moves focus, presses keys and types, step by step.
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
     * Drags a page corner of the open desktop book and lets go.
     * @param drag - The drag.
     * @param drag.corner - Which corner.
     * @param drag.reach - Pixels to pull.
     * @param drag.restMs - Time to hold still before letting go, or "flick" to let go while the sheet is on its way.
     */
    private dragCorner({ corner, reach, restMs }: CornerDrag) {
        const pointer = { eventConstructor: 'PointerEvent', button: 0, pointerId: 1, clientY: 400 };
        const startX = corner === 'next' ? 900 : 100;
        const endX = startX + (corner === 'next' ? -reach : reach);

        cy.get(selectors.peel(corner)).trigger('pointerdown', { ...pointer, clientX: startX, force: true });
        cy.window().trigger('pointermove', { ...pointer, clientX: (startX + endX) / 2 });
        if (restMs === 'flick') {
            this.letGoMoving({ ...pointer, clientX: endX });
            return;
        }
        cy.window().trigger('pointermove', { ...pointer, clientX: endX });
        cy.wait(restMs);
        cy.window().trigger('pointerup', { ...pointer, clientX: endX });
    }

    /**
     * Pulls to the end and lets go two frames later, while the sheet is still on its way there. Both are sent in one
     * step, so that no time between commands lets the sheet come to rest.
     * @param pointer - Where the pull ends.
     */
    private letGoMoving(pointer: PointerEventInit) {
        cy.window().then(
            (win) =>
                new Cypress.Promise<void>((resolve) => {
                    win.dispatchEvent(new win.PointerEvent('pointermove', pointer));
                    win.requestAnimationFrame(() =>
                        win.requestAnimationFrame(() => {
                            win.dispatchEvent(new win.PointerEvent('pointerup', pointer));
                            resolve();
                        }),
                    );
                }),
        );
    }

    /**
     * Waits until the page has drawn two more frames.
     */
    private waitForFrames() {
        cy.window().then(
            (win) =>
                new Cypress.Promise<void>((resolve) => {
                    win.requestAnimationFrame(() => win.requestAnimationFrame(() => resolve()));
                }),
        );
    }

    /**
     * Makes the window another size, and waits until the page has heard of it.
     * @param width - New width.
     * @param height - New height.
     * @example appPage.resizeWindow(390, 664);
     */
    resizeWindow(width: number, height: number) {
        cy.viewport(width, height);
        cy.window().its('innerHeight').should('eq', height);
        // A resize is told before the next frame is drawn.
        this.waitForFrames();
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
     * Turns the open book by its corners, once the lists have loaded, and waits for each page to change.
     * @param count - How many spreads or pages, back when negative.
     */
    private turnSpreads(count: number) {
        const corner = selectors.peel(count < 0 ? 'prev' : 'next');

        // A list that is still loading has one page only, so the book would turn past it.
        cy.get(selectors.part('loading')).should('not.exist');
        cy.get(selectors.deviceFrame)
            .invoke('attr', 'data-mode')
            .then((mode) => {
                const shown = mode === 'pc' ? selectors.spreadNumber : selectors.padLive;

                Cypress._.times(Math.abs(count), () => {
                    cy.get(shown)
                        .invoke('text')
                        .then((before) => {
                            cy.get(corner).click();
                            cy.get(shown).should('not.have.text', before);
                        });
                });
            });
    }

    /**
     * Checks the tabs, the heading and the page edges of the notebook.
     * @param expected - Only what is given is checked.
     * @param expected.openTab - Chapter whose tab at the foot is marked as the open one.
     * @param expected.bottomTabs - Chapters with a tab at the foot.
     * @param expected.heading - Heading on the open page.
     * @param expected.edges - Page edges that show below the page.
     * @param expected.height - Height of the page in pixels.
     * @param expected.isWhole - Nothing of the page is cut off, and its bottom corner is on the screen.
     * @example appPage.checkPad({ openTab: 'schedule', bottomTabs: ['schedule', 'notes', 'money', 'journal'] });
     */
    checkPad({ openTab, bottomTabs, heading, edges, height, isWhole }: PadExpectations) {
        if (height !== undefined) cy.get(selectors.padShell).should('have.css', 'height', `${height}px`);
        if (isWhole) {
            cy.get(selectors.padLive).should(([page]) => {
                expect(page.scrollHeight - page.clientHeight).to.be.at.most(2);
            });
            cy.get(selectors.peel('next')).should(([corner]) => {
                expect(corner.getBoundingClientRect().bottom).to.be.at.most(
                    corner.ownerDocument.defaultView!.innerHeight,
                );
            });
        }
        if (openTab !== undefined) {
            cy.get(selectors.currentPadTab).should('have.attr', 'data-test', `pad-tab-${openTab}`);
        }
        if (bottomTabs !== undefined) {
            cy.get(selectors.padBottomTabs).should(($tabs) => {
                expect($tabs.toArray().map((tab) => tab.getAttribute('data-test'))).to.deep.equal(
                    bottomTabs.map((name) => `pad-tab-${name}`),
                );
            });
        }
        if (heading !== undefined) cy.get(selectors.padLive).should('contain.text', heading);
        if (edges !== undefined) cy.get(selectors.padShell).should('have.attr', 'data-edges', String(edges));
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
    private checkSpread({ pages, blankPage, goesOn, leftTabs, rightTabs, joinedTabs }: SpreadExpectations) {
        if (pages !== undefined) cy.get(selectors.spreadNumber).should('have.text', pages);
        if (blankPage !== undefined) cy.get(selectors.blankPage).should('have.length', Number(blankPage));
        if (goesOn !== undefined) {
            cy.get(selectors.pcShell).should(($shell) => {
                expect($shell.find(selectors.ruledList).length > 0).to.equal(goesOn);
            });
        }
        if (leftTabs !== undefined) checkTabs(selectors.sideTabs('left'), leftTabs);
        if (rightTabs !== undefined) checkTabs(selectors.sideTabs('right'), rightTabs);
        if (joinedTabs !== undefined) checkTabs(selectors.joinedTabs, joinedTabs);
    }

    /**
     * Presses "Reset" and answers its question.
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
     * Retries a failed page or list.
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
        if (mode === 'pc') {
            cy.get(selectors.pcTab(name)).should('have.attr', 'aria-current', 'page');
            cy.get(selectors.currentPcTab).should('have.length', 1);
            cy.get(selectors.pcLeft).should('have.attr', 'aria-label', `${label} left page`);
            return;
        }
        // A page of the notebook says its chapter: the tab goes over to the back with the chapter's first page.
        cy.get(selectors.padLive)
            .should('be.visible')
            .and('contain.text', label)
            .and(($page) => expect($page.attr('data-chapter')?.toLowerCase()).to.equal(name));
    }

    /**
     * Checks how the book itself is shown.
     * @param expected - Only what is given is checked.
     * @param expected.mode - Layout of the book.
     * @param expected.cover - Which closed covers are shown.
     * @param expected.ribbon - Which bookmark ribbons are there.
     * @param expected.padBack - Chapter on the notebook back, true for any.
     * @param expected.pages - Page numbers of the open book, such as 'p. 3-4 of 50'.
     * @param expected.blankPage - Whether its right page is left blank.
     * @param expected.goesOn - Whether a list is ruled off to go on over the leaf.
     * @param expected.leftTabs - Chapters with a tab on the left.
     * @param expected.rightTabs - Chapters with a tab on the right.
     * @param expected.joinedTabs - Chapters whose tab is part of a page in sight.
     * @example appPage.checkBook({ mode: 'pc', cover: { front: true, back: false } });
     */
    checkBook({ mode, cover, ribbon, padBack, ...open }: BookExpectations) {
        this.checkSpread(open);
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
        switch (padBack) {
            case undefined:
                break;
            case false:
                cy.get(selectors.padBackBanner).should('not.exist');
                break;
            case true:
                cy.get(selectors.padBackBanner).should('be.visible');
                break;
            default:
                cy.get(selectors.padBackBanner).should('be.visible').and('contain.text', padBack);
        }
    }

    /**
     * Checks texts, messages, questions and loading lists.
     * @param expected - Only what is given is checked.
     * @param expected.shown - Texts on the open pages.
     * @param expected.hidden - Texts that must not be on them.
     * @param expected.error - Part of the failure message, or false.
     * @param expected.isErrorInView - Whether the message is on screen.
     * @param expected.notice - The line that says what was done.
     * @param expected.question - Question shown, or false.
     * @param expected.part - State of a list, or "ready" when every list has loaded.
     * @example appPage.checkPage({ error: false, part: 'ready' });
     */
    checkPage({ shown, hidden, error, isErrorInView, notice, question, part }: PageExpectations) {
        shown?.forEach((text) => cy.get(selectors.stage).should('contain.text', text));
        hidden?.forEach((text) => cy.get(selectors.stage).should('not.contain.text', text));
        switch (error) {
            case undefined:
                break;
            case false:
                cy.get(selectors.error).should('not.exist');
                break;
            default:
                cy.get(selectors.error).should('contain.text', error);
        }
        if (isErrorInView) {
            cy.get(selectors.error).should(([message]) => {
                const { top, bottom } = message.getBoundingClientRect();
                expect(top).to.be.at.least(0);
                expect(bottom).to.be.at.most(Cypress.config('viewportHeight'));
            });
        }
        if (notice !== undefined) cy.get(selectors.status).should('be.visible').and('have.text', notice);
        switch (question) {
            case undefined:
                break;
            case false:
                cy.get(selectors.question).should('not.exist');
                break;
            default:
                cy.get(selectors.question).should('be.visible').and('contain.text', question);
        }
        switch (part) {
            case undefined:
                break;
            case 'ready':
                cy.get(selectors.part('loading')).should('not.exist');
                cy.get(selectors.part('failed')).should('not.exist');
                break;
            default:
                cy.get(selectors.part(part)).should('be.visible');
        }
    }

    /**
     * Checks where the keyboard is.
     * @param expected - Only what is given is checked.
     * @param expected.control - data-test name of the control that has it.
     * @param expected.tab - Chapter whose side tab has it.
     * @param expected.isOnCover - Focus on the button that opens the book.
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
