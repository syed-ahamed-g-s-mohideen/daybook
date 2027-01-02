import journalPage from '@support/pages/journalPage/journalPage';
import appPage, { type ChapterName } from '@support/pages/appPage/appPage';
import settingsPage from '@support/pages/settingsPage/settingsPage';
import todayPage from '@support/pages/todayPage/todayPage';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';
import { SAMPLE } from '../../tests/sample';

describe('Navigation & Book Shell', () => {
    const CHAPTERS: { name: ChapterName; label: string }[] = [
        { name: 'dashboard', label: 'Dashboard' },
        { name: 'schedule', label: 'Schedule' },
        { name: 'notes', label: 'Notes' },
        { name: 'money', label: 'Money' },
        { name: 'journal', label: 'Journal' },
        { name: 'today', label: 'Today' },
    ];

    /**
     * Test Description: Side tabs mark the current chapter and label the page.
     */
    it('Navigates across all 6 chapters via side bookmark tabs', TEST_TAG_SMOKE, () => {
        appPage.visit('/');
        appPage.checkBook({ mode: 'pc' });
        appPage.checkChapter('today', 'Today');

        appPage.goTo('today');
        appPage.checkChapter('today', 'Today');

        CHAPTERS.forEach(({ name, label }) => {
            appPage.goTo(name);
            appPage.checkChapter(name, label);
        });
    });

    /**
     * Test Description: Reload, back, forward and unknown paths.
     */
    it('Preserves chapter across reload, history navigation, and unknown routes', TEST_TAG_REGRESSION, () => {
        appPage.visit('/');
        appPage.goTo('notes');
        appPage.checkChapter('notes', 'Notes');
        appPage.goTo('money');
        appPage.checkChapter('money', 'Money');

        cy.reload();
        appPage.checkChapter('money', 'Money');

        cy.go('back');
        appPage.checkChapter('notes', 'Notes');
        cy.go('forward');
        appPage.checkChapter('money', 'Money');

        appPage.visit('/does-not-exist');
        appPage.checkChapter('today', 'Today');
    });

    /**
     * Test Description: Covers, ribbon, corner peels and hash changes.
     */
    it('Operates PC covers, silk ribbon bookmark, corner peels, and hashchange auto-open', TEST_TAG_REGRESSION, () => {
        appPage.visit();
        cy.window().then((win) => win.localStorage.setItem('daybook:bookmark', '99'));
        cy.reload();
        appPage.checkBook({ cover: { front: true }, ribbon: { closed: true } });

        settingsPage.configureSettings({ theme: 'next' });
        settingsPage.checkTheme('espresso', 'Espresso');

        appPage.turnBook({ open: 'front' });
        appPage.checkChapter('today', 'Today');

        appPage.turnBook({ peel: 'prev' });
        appPage.checkBook({ cover: { front: true } });
        appPage.turnBook({ board: 'front' });
        appPage.checkChapter('today', 'Today');

        appPage.goTo('notes');
        appPage.checkChapter('notes', 'Notes');
        appPage.turnBook({ ribbon: 'spine' }, { close: 'front' });
        appPage.checkBook({ cover: { front: true }, ribbon: { closed: true } });
        appPage.turnBook({ ribbon: 'closed' });
        appPage.checkChapter('notes', 'Notes');

        appPage.turnBook({ ribbon: 'spine' }, { close: 'front' });
        appPage.checkBook({ cover: { front: true }, ribbon: { closed: false } });
        appPage.turnBook({ open: 'front' });
        appPage.checkChapter('today', 'Today');
        appPage.goTo('money');
        appPage.checkChapter('money', 'Money');
        appPage.goTo('today');
        appPage.checkChapter('today', 'Today');

        // A corner turns one spread, and To-do and Checklists lie between Today and the Dashboard.
        appPage.turnBook({ ribbon: 'spine' }, { spreads: 1 });
        appPage.checkBook({ pages: 'p. 3-4 of 22' });
        appPage.turnBook({ spreads: 2 });
        appPage.checkChapter('dashboard', 'Dashboard');
        appPage.goTo('money');
        appPage.checkChapter('money', 'Money');
        // Month, Recurring, Accounts and Journal follow Money before the back cover.
        appPage.turnBook({ spreads: 4 }, { peel: 'next' });
        appPage.checkBook({ cover: { back: true } });

        settingsPage.configureSettings({ theme: 'next' });
        settingsPage.checkTheme('midnight', 'Midnight');
        appPage.turnBook({ open: 'back' });
        appPage.checkChapter('journal', 'Journal');

        appPage.turnBook({ close: 'back' });
        appPage.checkBook({ cover: { back: true } });
        appPage.turnBook({ board: 'back' });
        appPage.checkChapter('journal', 'Journal');

        appPage.turnBook({ ribbon: 'spine' }, { close: 'back' });
        appPage.checkBook({ cover: { back: true }, ribbon: { closed: true } });
        appPage.turnBook({ ribbon: 'closed' });
        appPage.checkChapter('journal', 'Journal');

        appPage.turnBook({ peel: 'prev' });
        appPage.checkChapter('money', 'Money');

        appPage.turnBook({ close: 'front' });
        appPage.checkBook({ cover: { front: true } });
        cy.window().then((win) => {
            win.location.hash = '#/schedule';
        });
        appPage.checkChapter('schedule', 'Schedule');

        appPage.resetData({ answer: 'yes' });
        appPage.goTo('today');
        todayPage.checkSection('tasks', { text: SAMPLE.task });
    });

    /**
     * Test Description: Opens an address that does not exist as the first page, and lands on Today.
     */
    it('Opens Today when the first address is unknown', TEST_TAG_REGRESSION, () => {
        appPage.visit('/does-not-exist');
        appPage.checkChapter('today', 'Today');
    });

    /**
     * Test Description: A bookmarked chapter survives a reload.
     */
    it('Remembers the bookmark over a reload', TEST_TAG_REGRESSION, () => {
        appPage.visit();
        appPage.turnBook({ open: 'front' });
        appPage.goTo('notes');
        appPage.checkChapter('notes', 'Notes');
        appPage.turnBook({ ribbon: 'spine' });

        // A new session's first visit, without a chapter, starts at the cover.
        cy.clearAllSessionStorage();
        cy.visit('/?again');
        appPage.checkBook({ cover: { front: true } });
        appPage.turnBook({ ribbon: 'closed' });
        appPage.checkChapter('notes', 'Notes');
    });

    /**
     * Test Description: The last page reopens within one session.
     */
    it('Opens the last page on a second visit', TEST_TAG_REGRESSION, () => {
        appPage.visit();
        appPage.checkBook({ cover: { front: true } });
        appPage.turnBook({ open: 'front' });
        appPage.goTo('schedule');
        appPage.checkChapter('schedule', 'Schedule');

        cy.visit('/?again');
        appPage.checkChapter('schedule', 'Schedule');
    });

    /**
     * Test Description: Focus lands on the button that reopens the book.
     */
    it('Closes the book from the keyboard and keeps the focus', TEST_TAG_REGRESSION, () => {
        appPage.visit('/');
        appPage.checkChapter('today', 'Today');

        appPage.useKeyboard({ focus: 'peel-prev', keys: ['SPACE'] });
        appPage.checkBook({ cover: { front: true } });
        appPage.checkFocus({ isOnCover: true });

        appPage.useKeyboard({ keys: ['SPACE'] });
        appPage.checkChapter('today', 'Today');
        appPage.checkFocus({ tab: 'today' });
    });

    /**
     * Test Description: Drags the edge of the open book until the front cover is shut.
     */
    it('Closes the book by dragging its edge', TEST_TAG_REGRESSION, () => {
        appPage.visit('/notes');
        appPage.checkChapter('notes', 'Notes');

        appPage.turnBook({ dragShut: true });
        appPage.checkBook({ cover: { front: true } });
    });

    /**
     * Test Description: A page dragged by its corner turns when pulled far or flicked, and lies back when barely pulled.
     */
    it('Turns a page by dragging its corner', TEST_TAG_REGRESSION, () => {
        appPage.visit('/');
        appPage.checkChapter('today', 'Today');

        appPage.turnBook({ drag: { corner: 'next', reach: 40, restMs: 900 } });
        appPage.checkBook({ pages: 'p. 1-2 of 22' });

        appPage.turnBook({ drag: { corner: 'next', reach: 600, restMs: 900 } });
        appPage.checkBook({ pages: 'p. 3-4 of 22' });

        appPage.turnBook({ drag: { corner: 'prev', reach: 600, restMs: 60 } });
        appPage.checkBook({ pages: 'p. 1-2 of 22' });
        appPage.checkChapter('today', 'Today');

        // Pulled hardly at all, but let go on the move.
        appPage.turnBook({ drag: { corner: 'next', reach: 110, restMs: 'flick' } });
        appPage.checkBook({ pages: 'p. 3-4 of 22' });
    });

    /**
     * Test Description: On a phone's short page nothing is cut off; a keyboard leaves the page as it is, a turned phone does not.
     */
    it('Fits the notebook to a short phone, also under the keyboard', TEST_TAG_REGRESSION, () => {
        appPage.visit('/');
        todayPage.configureToday({ sample: true });
        appPage.resizeWindow(390, 664);
        appPage.checkPad({ heading: 'Overview', height: 540, isWhole: true });

        appPage.goTo('journal', 'pad');
        journalPage.configureJournal({ text: 'Before' });
        appPage.resizeWindow(390, 380);
        appPage.checkPad({ height: 540 });
        appPage.useKeyboard({ type: ' and during' });
        journalPage.checkJournal({ text: 'Before and during' });

        appPage.resizeWindow(600, 380);
        appPage.checkPad({ height: 420 });
    });

    /**
     * Test Description: Opens the notebook with the cover button, turns pages by the corners and the rolled page on both sides.
     */
    it('Turns the tablet notebook by its cover button, corners and rolled page', TEST_TAG_REGRESSION, () => {
        cy.viewport(768, 1024);
        appPage.visit();
        appPage.checkBook({ mode: 'tablet' });

        appPage.turnBook({ open: 'front' });
        appPage.checkChapter('today', 'Today', 'pad');
        // Today turns through its overview, the open tasks, the done ones and the checklists, a page at a time.
        ["On Today's Schedule", 'Open', 'Done', 'Checklists'].forEach((heading) => {
            appPage.turnBook({ peel: 'next' });
            appPage.checkPad({ heading });
        });
        appPage.turnBook({ peel: 'next' });
        appPage.checkChapter('dashboard', 'Dashboard', 'pad');
        appPage.turnBook({ peel: 'prev' });
        appPage.checkChapter('today', 'Checklists', 'pad');

        appPage.goTo('notes', 'pad');
        appPage.checkChapter('notes', 'Pinned Notes', 'pad');
        // The rolled page goes back one page: the second of Schedule.
        appPage.turnBook({ rolledPage: true });
        appPage.checkChapter('schedule', 'Upcoming 30 Days', 'pad');

        appPage.turnBook({ flip: 'right' });
        appPage.checkBook({ padBack: 'Schedule' });
        appPage.goTo('today', 'pad');
        appPage.checkBook({ padBack: 'Today' });
        appPage.turnBook({ rolledPage: true });
        appPage.checkBook({ padBack: 'Dashboard' });
    });

    /**
     * Test Description: Covers, flips, peels and resizing on the spiral pad.
     */
    it(
        'Operates tablet and phone spiral pad covers, back-side flips, and responsive resize',
        TEST_TAG_REGRESSION,
        () => {
            cy.viewport(390, 844);
            appPage.visit();
            appPage.checkBook({ mode: 'phone' });
            appPage.checkBook({ cover: { front: true } });

            settingsPage.configureSettings({ theme: 'next' });
            settingsPage.checkTheme('espresso', 'Espresso');

            appPage.turnBook({ flip: 'right' });
            appPage.checkBook({ cover: { back: true } });
            appPage.turnBook({ open: 'pad' });
            appPage.checkBook({ cover: { front: true } });

            appPage.turnBook({ peel: 'next' });
            appPage.checkChapter('today', 'Today', 'pad');
            appPage.turnBook({ peel: 'prev' });
            appPage.checkBook({ cover: { front: true } });

            appPage.goTo('schedule', 'pad', true);
            appPage.checkChapter('schedule', 'Routines & Highlights', 'pad');

            appPage.turnBook({ flip: 'right' });
            appPage.checkBook({ padBack: 'Dashboard' });
            appPage.goTo('today', 'pad');
            appPage.checkBook({ padBack: 'Today' });
            appPage.turnBook({ peel: 'prev' });
            appPage.checkBook({ padBack: 'Dashboard' });
            appPage.turnBook({ peel: 'next' });
            appPage.checkBook({ padBack: 'Today' });
            // A tab pressed on the back stays on the back.
            appPage.goTo('today', 'pad');
            appPage.checkBook({ padBack: 'Today' });
            appPage.turnBook({ bringFront: true });
            appPage.checkBook({ padBack: false });
            appPage.checkChapter('today', 'Today', 'pad');

            appPage.goTo('notes', 'pad');
            appPage.turnBook({ flip: 'right' });
            appPage.checkBook({ padBack: true });
            appPage.turnBook({ bringFront: true });
            appPage.checkBook({ padBack: false });

            appPage.goTo('money', 'pad');
            appPage.checkChapter('money', 'Accounts & Month', 'pad');
            ['Ledger', 'Due in January', 'Year 2026', 'Going out', 'Coming in', 'New account', 'Your accounts'].forEach(
                (label) => {
                    appPage.turnBook({ peel: 'next' });
                    appPage.checkChapter('money', label, 'pad');
                },
            );
            // The day to write on, then the days before it.
            appPage.turnBook({ peel: 'next' });
            appPage.checkChapter('journal', 'Thursday', 'pad');
            appPage.turnBook({ peel: 'next' });
            appPage.checkChapter('journal', 'Earlier days', 'pad');
            appPage.turnBook({ peel: 'next' });
            appPage.checkBook({ cover: { back: true } });
            appPage.turnBook({ peel: 'prev' });
            appPage.checkChapter('journal', 'Earlier days', 'pad');

            appPage.turnBook({ peel: 'next' });
            appPage.checkBook({ cover: { back: true } });
            appPage.turnBook({ open: 'pad' });
            appPage.checkChapter('journal', 'Earlier days', 'pad');

            appPage.turnBook({ flip: 'left' });
            appPage.checkBook({ padBack: true });
            appPage.turnBook({ flip: 'left' });
            appPage.checkBook({ padBack: false });

            cy.viewport(768, 1024);
            appPage.checkBook({ mode: 'tablet' });
            cy.viewport(1280, 800);
            appPage.checkBook({ mode: 'pc' });
            appPage.checkBook({ ribbon: { spine: true } });
        },
    );

    /**
     * Test Description: Opens saved addresses of pages that now belong to another one.
     */
    it('Leads old addresses to the page that holds the content', TEST_TAG_REGRESSION, () => {
        appPage.visit('/money/transactions');
        appPage.checkChapter('money', 'Money');

        appPage.visit('/settings');
        appPage.checkChapter('today', 'Today');
        settingsPage.checkProfile({ menuOpen: true });
    });

    /**
     * Test Description: Opens the bookmark that was saved as a number before it was saved as an address.
     */
    it('Understands a bookmark saved as a number', TEST_TAG_REGRESSION, () => {
        appPage.visit();
        cy.window().then((win) => win.localStorage.setItem('daybook:bookmark', '3'));
        cy.reload();
        appPage.turnBook({ ribbon: 'closed' });
        appPage.checkChapter('notes', 'Notes');
    });

    /**
     * Test Description: The tabs at the foot of the open book turn to each part of Today and of Money.
     */
    it('Turns to the parts of a chapter by the tabs at its foot', TEST_TAG_REGRESSION, () => {
        appPage.visit('/');
        for (const [section, hash] of [
            ['checklists', '#/checklists'],
            ['to-do', '#/tasks'],
            ['overview', '#/'],
        ]) {
            appPage.turnBook({ section });
            cy.location('hash').should('eq', hash);
        }

        appPage.goTo('money');
        for (const [section, hash] of [
            ['accounts', '#/money/accounts'],
            ['month', '#/money/month'],
            ['recurring', '#/money/recurring'],
            ['ledger', '#/money'],
        ]) {
            appPage.turnBook({ section });
            cy.location('hash').should('eq', hash);
        }
    });
});
