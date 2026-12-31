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
        appPage.verifyMode('pc');
        appPage.verifyChapter('today', 'Today');

        appPage.goTo('today');
        appPage.verifyChapter('today', 'Today');

        CHAPTERS.forEach(({ name, label }) => {
            appPage.goTo(name);
            appPage.verifyChapter(name, label);
        });
    });

    /**
     * Test Description: Keeps chapter across reload, supports browser back/forward, and redirects unknown hash paths to Today.
     */
    it('Preserves chapter across reload, history navigation, and unknown routes', TEST_TAG_REGRESSION, () => {
        appPage.visit('/');
        appPage.goTo('notes');
        appPage.verifyChapter('notes', 'Notes');
        appPage.goTo('money');
        appPage.verifyChapter('money', 'Money');

        cy.reload();
        appPage.verifyChapter('money', 'Money');

        cy.go('back');
        appPage.verifyChapter('notes', 'Notes');
        cy.go('forward');
        appPage.verifyChapter('money', 'Money');

        appPage.visit('/does-not-exist');
        appPage.verifyChapter('today', 'Today');
    });

    /**
     * Test Description: Opens and closes PC front and back covers, toggles the crimson silk bookmark ribbon, uses corner peels, and auto-opens on hash change.
     */
    it('Operates PC covers, silk ribbon bookmark, corner peels, and hashchange auto-open', TEST_TAG_REGRESSION, () => {
        appPage.visit();
        cy.window().then((win) => win.localStorage.setItem('daybook:bookmark', '99'));
        cy.reload();
        appPage.verifyCover('front', true);
        appPage.verifyRibbon('closed', true);

        settingsPage.clickThemeToggle();
        settingsPage.verifyTheme('espresso', 'Espresso');

        appPage.clickCoverAction('front');
        appPage.verifyChapter('today', 'Today');

        appPage.turnByPeel('prev');
        appPage.verifyCover('front', true);
        appPage.openCover('front');
        appPage.verifyChapter('today', 'Today');

        appPage.goTo('notes');
        appPage.verifyChapter('notes', 'Notes');
        appPage.clickRibbon('spine');
        appPage.closeCover('front');
        appPage.verifyCover('front', true);
        appPage.verifyRibbon('closed', true);
        appPage.clickRibbon('closed');
        appPage.verifyChapter('notes', 'Notes');

        appPage.clickRibbon('spine');
        appPage.closeCover('front');
        appPage.verifyCover('front', true);
        appPage.verifyRibbon('closed', false);
        appPage.clickCoverAction('front');
        appPage.verifyChapter('today', 'Today');
        appPage.goTo('money');
        appPage.verifyChapter('money', 'Money');
        appPage.goTo('today');
        appPage.verifyChapter('today', 'Today');

        appPage.clickRibbon('spine');
        appPage.turnByPeel('next');
        appPage.verifyChapter('dashboard', 'Dashboard');
        appPage.goTo('money');
        appPage.verifyChapter('money', 'Money');
        appPage.turnByPeel('next');
        appPage.verifyCover('back', true);

        settingsPage.clickThemeToggle();
        settingsPage.verifyTheme('midnight', 'Midnight');
        appPage.clickCoverAction('back');
        appPage.verifyChapter('money', 'Money');

        appPage.closeCover('back');
        appPage.verifyCover('back', true);
        appPage.openCover('back');
        appPage.verifyChapter('money', 'Money');

        appPage.clickRibbon('spine');
        appPage.closeCover('back');
        appPage.verifyCover('back', true);
        appPage.verifyRibbon('closed', true);
        appPage.clickRibbon('closed');
        appPage.verifyChapter('money', 'Money');

        appPage.turnByPeel('prev');
        appPage.verifyChapter('notes', 'Notes');

        appPage.closeCover('front');
        appPage.verifyCover('front', true);
        cy.window().then((win) => {
            win.location.hash = '#/schedule';
        });
        appPage.verifyChapter('schedule', 'Schedule');

        appPage.clickReset();
        appPage.answerQuestion('yes');
        appPage.goTo('today');
        todayPage.verifySection('tasks', { text: 'Renew the bike insurance' });
    });

    /**
     * Test Description: Opens an address that does not exist as the first page, and lands on Today.
     */
    it('Opens Today when the first address is unknown', TEST_TAG_REGRESSION, () => {
        appPage.visit('/does-not-exist');
        appPage.verifyChapter('today', 'Today');
    });

    /**
     * Test Description: Bookmarks Notes and verifies that the closed book still opens there after a reload.
     */
    it('Remembers the bookmark over a reload', TEST_TAG_REGRESSION, () => {
        appPage.visit();
        appPage.clickCoverAction('front');
        appPage.goTo('notes');
        appPage.verifyChapter('notes', 'Notes');
        appPage.clickRibbon('spine');

        // The first visit of a new browser session, without a chapter in the address, starts at the closed cover.
        cy.clearAllSessionStorage();
        cy.visit('/?again');
        appPage.verifyCover('front', true);
        appPage.clickRibbon('closed');
        appPage.verifyChapter('notes', 'Notes');
    });

    /**
     * Test Description: Comes back to the plain address in the same browser session, and finds the page that was open last.
     */
    it('Opens the last page on a second visit', TEST_TAG_REGRESSION, () => {
        appPage.visit();
        appPage.verifyCover('front', true);
        appPage.clickCoverAction('front');
        appPage.goTo('schedule');
        appPage.verifyChapter('schedule', 'Schedule');

        cy.visit('/?again');
        appPage.verifyChapter('schedule', 'Schedule');
    });

    /**
     * Test Description: Closes the book from the keyboard, and finds the focus on the button that opens it again.
     */
    it('Closes the book from the keyboard and keeps the focus', TEST_TAG_REGRESSION, () => {
        appPage.visit('/');
        appPage.verifyChapter('today', 'Today');

        appPage.pressPeel('prev');
        appPage.verifyCover('front', true);
        appPage.verifyCoverHasFocus();

        appPage.pressButton();
        appPage.verifyChapter('today', 'Today');
        appPage.verifyTabHasFocus('today');
    });

    /**
     * Test Description: Drags the edge of the open book until the front cover is shut.
     */
    it('Closes the book by dragging its edge', TEST_TAG_REGRESSION, () => {
        appPage.visit('/notes');
        appPage.verifyChapter('notes', 'Notes');

        appPage.dragCoverShut();
        appPage.verifyCover('front', true);
    });

    /**
     * Test Description: Opens the notebook with the cover button, turns pages by the corners and the rolled page on both sides.
     */
    it('Turns the tablet notebook by its cover button, corners and rolled page', TEST_TAG_REGRESSION, () => {
        cy.viewport(768, 1024);
        appPage.visit();
        appPage.verifyMode('tablet');

        appPage.clickCoverAction('front');
        appPage.verifyChapter('today', 'Today', 'pad');
        appPage.turnByPeel('next');
        appPage.verifyChapter('dashboard', 'Dashboard', 'pad');
        appPage.turnByPeel('prev');
        appPage.verifyChapter('today', 'Today', 'pad');

        appPage.goTo('notes', 'pad');
        appPage.verifyChapter('notes', 'Pinned Notes', 'pad');
        appPage.clickRolledPage();
        appPage.verifyChapter('schedule', 'Routines & Highlights', 'pad');

        appPage.flipPad('right');
        appPage.verifyPadBack(true, 'Dashboard');
        appPage.goTo('today', 'pad');
        appPage.verifyPadBack(true, 'Today');
        appPage.clickRolledPage();
        appPage.verifyPadBack(true, 'Dashboard');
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
            appPage.verifyMode('phone');
            appPage.verifyCover('front', true);

            settingsPage.clickThemeToggle();
            settingsPage.verifyTheme('espresso', 'Espresso');

            appPage.flipPad('right');
            appPage.verifyCover('back', true);
            appPage.clickCoverAction('pad');
            appPage.verifyCover('front', true);

            appPage.turnByPeel('next');
            appPage.verifyChapter('today', 'Today', 'pad');
            appPage.turnByPeel('prev');
            appPage.verifyCover('front', true);

            appPage.goTo('schedule', 'pad', true);
            appPage.verifyChapter('schedule', 'Routines & Highlights', 'pad');

            appPage.flipPad('right');
            appPage.verifyPadBack(true, 'Dashboard');
            appPage.goTo('today', 'pad');
            appPage.verifyPadBack(true, 'Today');
            appPage.turnByPeel('prev');
            appPage.verifyPadBack(true, 'Dashboard');
            appPage.turnByPeel('next');
            appPage.verifyPadBack(true, 'Today');
            appPage.goTo('today', 'pad');
            appPage.verifyPadBack(false);
            appPage.verifyChapter('today', 'Today', 'pad');

            appPage.goTo('notes', 'pad');
            appPage.flipPad('right');
            appPage.verifyPadBack(true);
            appPage.bringPadPageFront();
            appPage.verifyPadBack(false);

            appPage.goTo('money', 'pad');
            appPage.verifyChapter('money', 'Accounts & Month', 'pad');
            appPage.turnByPeel('next');
            appPage.verifyCover('back', true);
            appPage.turnByPeel('prev');
            appPage.verifyChapter('money', 'Accounts & Month', 'pad');

            appPage.turnByPeel('next');
            appPage.verifyCover('back', true);
            appPage.clickCoverAction('pad');
            appPage.verifyChapter('money', 'Accounts & Month', 'pad');

            appPage.flipPad('left');
            appPage.verifyPadBack(true);
            appPage.flipPad('left');
            appPage.verifyPadBack(false);

            cy.viewport(768, 1024);
            appPage.verifyMode('tablet');
            cy.viewport(1280, 800);
            appPage.verifyMode('pc');
            appPage.verifyRibbon('spine', true);
        },
    );

    /**
     * Test Description: Opens saved addresses of pages that now belong to another one.
     */
    it('Leads old addresses to the page that holds the content', TEST_TAG_REGRESSION, () => {
        appPage.visit('/money/transactions');
        appPage.verifyChapter('money', 'Money');

        appPage.visit('/settings');
        appPage.verifyChapter('today', 'Today');
        settingsPage.verifyProfile({ menuOpen: true });
    });

    /**
     * Test Description: Opens the bookmark that was saved as a number before it was saved as an address.
     */
    it('Understands a bookmark saved as a number', TEST_TAG_REGRESSION, () => {
        appPage.visit();
        cy.window().then((win) => win.localStorage.setItem('daybook:bookmark', '3'));
        cy.reload();
        appPage.clickRibbon('closed');
        appPage.verifyChapter('notes', 'Notes');
    });
});
