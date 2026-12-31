import appPage, { type ChapterName } from '@support/pages/appPage/appPage';
import settingsPage from '@support/pages/settingsPage/settingsPage';
import todayPage from '@support/pages/todayPage/todayPage';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Navigation & Book Shell', () => {
    const CHAPTERS: { name: ChapterName; label: string }[] = [
        { name: 'dashboard', label: 'Dashboard' },
        { name: 'schedule', label: 'Schedule' },
        { name: 'notes', label: 'Notes' },
        { name: 'money', label: 'Money' },
        { name: 'today', label: 'Today' },
    ];

    /**
     * Test Description: Opens every chapter from the PC side bookmark tabs and verifies aria-current and left page label.
     */
    it('Navigates across all 5 chapters via side bookmark tabs', TEST_TAG_SMOKE, () => {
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
     * Test Description: Keeps chapter across reload, supports browser back/forward, and redirects unknown hash paths to Today.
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
     * Test Description: Opens and closes PC front and back covers, toggles the crimson silk bookmark ribbon, uses corner peels, and auto-opens on hash change.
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

        appPage.turnBook({ ribbon: 'spine' }, { peel: 'next' });
        appPage.checkChapter('dashboard', 'Dashboard');
        appPage.goTo('money');
        appPage.checkChapter('money', 'Money');
        appPage.turnBook({ peel: 'next' });
        appPage.checkBook({ cover: { back: true } });

        settingsPage.configureSettings({ theme: 'next' });
        settingsPage.checkTheme('midnight', 'Midnight');
        appPage.turnBook({ open: 'back' });
        appPage.checkChapter('money', 'Money');

        appPage.turnBook({ close: 'back' });
        appPage.checkBook({ cover: { back: true } });
        appPage.turnBook({ board: 'back' });
        appPage.checkChapter('money', 'Money');

        appPage.turnBook({ ribbon: 'spine' }, { close: 'back' });
        appPage.checkBook({ cover: { back: true }, ribbon: { closed: true } });
        appPage.turnBook({ ribbon: 'closed' });
        appPage.checkChapter('money', 'Money');

        appPage.turnBook({ peel: 'prev' });
        appPage.checkChapter('notes', 'Notes');

        appPage.turnBook({ close: 'front' });
        appPage.checkBook({ cover: { front: true } });
        cy.window().then((win) => {
            win.location.hash = '#/schedule';
        });
        appPage.checkChapter('schedule', 'Schedule');

        appPage.resetData({ answer: 'yes' });
        appPage.goTo('today');
        todayPage.checkSection('tasks', { text: 'Renew the bike insurance' });
    });

    /**
     * Test Description: Opens an address that does not exist as the first page, and lands on Today.
     */
    it('Opens Today when the first address is unknown', TEST_TAG_REGRESSION, () => {
        appPage.visit('/does-not-exist');
        appPage.checkChapter('today', 'Today');
    });

    /**
     * Test Description: Bookmarks Notes and verifies that the closed book still opens there after a reload.
     */
    it('Remembers the bookmark over a reload', TEST_TAG_REGRESSION, () => {
        appPage.visit();
        appPage.turnBook({ open: 'front' });
        appPage.goTo('notes');
        appPage.checkChapter('notes', 'Notes');
        appPage.turnBook({ ribbon: 'spine' });

        // The first visit of a new browser session, without a chapter in the address, starts at the closed cover.
        cy.clearAllSessionStorage();
        cy.visit('/?again');
        appPage.checkBook({ cover: { front: true } });
        appPage.turnBook({ ribbon: 'closed' });
        appPage.checkChapter('notes', 'Notes');
    });

    /**
     * Test Description: Comes back to the plain address in the same browser session, and finds the page that was open last.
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
     * Test Description: Closes the book from the keyboard, and finds the focus on the button that opens it again.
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
     * Test Description: Opens the notebook with the cover button, turns pages by the corners and the rolled page on both sides.
     */
    it('Turns the tablet notebook by its cover button, corners and rolled page', TEST_TAG_REGRESSION, () => {
        cy.viewport(768, 1024);
        appPage.visit();
        appPage.checkBook({ mode: 'tablet' });

        appPage.turnBook({ open: 'front' });
        appPage.checkChapter('today', 'Today', 'pad');
        appPage.turnBook({ peel: 'next' });
        appPage.checkChapter('dashboard', 'Dashboard', 'pad');
        appPage.turnBook({ peel: 'prev' });
        appPage.checkChapter('today', 'Today', 'pad');

        appPage.goTo('notes', 'pad');
        appPage.checkChapter('notes', 'Pinned Notes', 'pad');
        appPage.turnBook({ rolledPage: true });
        appPage.checkChapter('schedule', 'Routines & Highlights', 'pad');

        appPage.turnBook({ flip: 'right' });
        appPage.checkBook({ padBack: 'Dashboard' });
        appPage.goTo('today', 'pad');
        appPage.checkBook({ padBack: 'Today' });
        appPage.turnBook({ rolledPage: true });
        appPage.checkBook({ padBack: 'Dashboard' });
    });

    /**
     * Test Description: Exercises tablet and phone spiral pad closed covers, side rim flips, turned-page banner, corner peels, and responsive resize.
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
            appPage.goTo('today', 'pad');
            appPage.checkBook({ padBack: false });
            appPage.checkChapter('today', 'Today', 'pad');

            appPage.goTo('notes', 'pad');
            appPage.turnBook({ flip: 'right' });
            appPage.checkBook({ padBack: true });
            appPage.turnBook({ bringFront: true });
            appPage.checkBook({ padBack: false });

            appPage.goTo('money', 'pad');
            appPage.checkChapter('money', 'Accounts & Month', 'pad');
            appPage.turnBook({ peel: 'next' });
            appPage.checkBook({ cover: { back: true } });
            appPage.turnBook({ peel: 'prev' });
            appPage.checkChapter('money', 'Accounts & Month', 'pad');

            appPage.turnBook({ peel: 'next' });
            appPage.checkBook({ cover: { back: true } });
            appPage.turnBook({ open: 'pad' });
            appPage.checkChapter('money', 'Accounts & Month', 'pad');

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
});
