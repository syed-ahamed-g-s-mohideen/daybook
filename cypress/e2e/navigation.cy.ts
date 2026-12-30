import appPage from '@support/pages/appPage/appPage';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Navigation', () => {
    const PAGES = [
        { link: 'dashboard', title: 'Dashboard' },
        { link: 'schedule', title: 'Schedule' },
        { link: 'to-do', title: 'To-do' },
        { link: 'checklists', title: 'Checklists' },
        { link: 'notes', title: 'Notes' },
        { link: 'money', title: 'Money' },
        { link: 'settings', title: 'Settings' },
        { link: 'today', title: 'Today' },
    ];

    const TABS = [
        { tab: 'transactions', title: 'Transactions' },
        { tab: 'recurring', title: 'Recurring' },
        { tab: 'accounts', title: 'Accounts' },
        { tab: 'overview', title: 'Money' },
    ];

    /**
     * Test Description: Follows every menu link and money tab and verifies the heading and the current mark.
     */
    it('Opens every page from the menu', TEST_TAG_SMOKE, () => {
        appPage.open();

        // --- Step 1: Follow each menu link ---
        PAGES.forEach(({ link, title }) => {
            appPage.goTo(link);
            appPage.verifyPage(link, title);
        });

        // --- Step 2: Follow each tab of the money section ---
        appPage.goTo('money');
        TABS.forEach(({ tab, title }) => {
            appPage.openMoneyTab(tab);
            appPage.verifyMoneyTab(tab, title);
        });
    });

    /**
     * Test Description: Reloads a page and goes back and forward with the browser.
     */
    it('Keeps the page over a reload and the back button', TEST_TAG_REGRESSION, () => {
        appPage.open();
        appPage.goTo('notes');
        appPage.goTo('money');
        appPage.openMoneyTab('accounts');

        cy.reload();
        appPage.verifyMoneyTab('accounts', 'Accounts');
        cy.go('back');
        appPage.verifyTitle('Money');
        cy.go('back');
        appPage.verifyPage('notes', 'Notes');
        cy.go('forward');
        appPage.verifyTitle('Money');
    });

    const unknown = [
        { address: '/nothing', title: 'Today' },
        { address: '/money/nothing', title: 'Money' },
    ];

    unknown.forEach(({ address, title }) => {
        /**
         * Test Description: Opens an address the app does not have and verifies that a page is still shown.
         */
        it(`Shows ${title} for the address ${address}`, TEST_TAG_REGRESSION, () => {
            appPage.visit(address);

            appPage.verifyTitle(title);
        });
    });

    /**
     * Test Description: Cycles between Forest, Espresso and Midnight book cover themes with one toggle and remembers it.
     */
    it('Switches book themes and keeps the chosen theme after reload', TEST_TAG_REGRESSION, () => {
        appPage.open();

        cy.get('[data-test=theme-toggle]').should('contain.text', 'Forest').click();
        cy.document().its('documentElement').should('have.attr', 'data-theme', 'espresso');
        cy.reload();
        cy.document().its('documentElement').should('have.attr', 'data-theme', 'espresso');

        cy.get('[data-test=theme-toggle]').should('contain.text', 'Espresso').click();
        cy.document().its('documentElement').should('have.attr', 'data-theme', 'midnight');

        cy.get('[data-test=theme-toggle]').should('contain.text', 'Midnight').click();
        cy.document().its('documentElement').should('have.attr', 'data-theme', 'forest');
    });

    /**
     * Test Description: Opens and closes Front and Back covers, bookmarks chapters with the silk ribbon, resets sample data from the header, and flips the mobile spiral pad.
     */
    it(
        'Opens and closes book covers, bookmarks pages, resets data, and flips the spiral pad',
        TEST_TAG_REGRESSION,
        () => {
            // --- Step 1: Root visit starts on Closed Front Hardcover with peeking silk bookmark ---
            cy.viewport(1280, 800);
            cy.visit('/');
            cy.get('[data-test=closed-cover-front]').should('be.visible');
            cy.get('[data-test=theme-toggle]').click();
            cy.get('[data-test=closed-ribbon]').click();
            appPage.verifyPage('notes', 'Notes');

            // --- Step 2: Clear and set silk spine ribbon bookmark, close to Front & Back covers ---
            cy.get('[data-test=spine-ribbon]').click();
            cy.reload();
            appPage.verifyTitle('Notes');
            cy.get('[data-test=close-front-cover]').click({ force: true });
            cy.get('[data-test=closed-ribbon]').should('not.exist');
            cy.get('[data-test=nav-today]').click({ force: true });
            appPage.verifyPage('today', 'Today');
            cy.get('[data-test=nav-today]').click();

            cy.get('[data-test=spine-ribbon]').click();
            cy.get('[data-test=close-front-cover]').click({ force: true });
            cy.get('[data-test=open-cover]').click();
            appPage.verifyTitle('Today');

            cy.get('[data-test=close-back-cover]').click({ force: true });
            cy.get('[data-test=closed-cover-back]').click(120, 80);
            appPage.verifyPage('settings', 'Settings');

            // Back cover when bookmark is on an earlier chapter (Today) vs active chapter (Settings)
            cy.get('[data-test=close-back-cover]').click({ force: true });
            cy.get('[data-test=closed-ribbon]').should('exist');
            cy.get('[data-test=open-cover]').click();
            appPage.verifyPage('settings', 'Settings');

            cy.get('[data-test=close-front-cover]').click({ force: true });
            cy.window().then((win) => {
                win.location.hash = '#/tasks';
            });
            appPage.verifyPage('to-do', 'To-do');

            // --- Step 3: In-book header Reset sample data button ---
            let confirmResult = false;
            cy.on('window:confirm', () => confirmResult);
            cy.get('[data-test=reset-book-data]').click();
            cy.then(() => {
                confirmResult = true;
            });
            cy.get('[data-test=reset-book-data]').click();
            appPage.goTo('today');
            cy.get('[data-test=due-tasks]').should('contain.text', 'Renew the bike insurance');

            // --- Step 4: Tablet & Phone spiral pad closed cover, peeking tabs, and 3D back-side flip ---
            cy.viewport(390, 844);
            cy.visit('/');
            cy.get('[data-test=closed-cover-front]').should('be.visible');
            cy.get('[data-test=theme-toggle]').click();
            cy.get('[data-test=pad-rim-right]').click({ force: true });
            cy.get('[data-test=closed-cover-back]').should('be.visible');
            cy.get('[data-test=open-cover]').click();
            cy.get('[data-test=closed-cover-front]').should('be.visible');
            cy.get('[data-test=open-cover]').click();
            appPage.verifyTitle('Today');
            cy.visit('/');
            cy.get('[data-test=nav-schedule]').click({ force: true });
            appPage.verifyTitle('Schedule');

            cy.get('[data-test=pad-rim-right]').click({ force: true });
            cy.get('[data-test=pad-bring-front]').should('be.visible');
            appPage.verifyTitle('Dashboard');
            cy.get('[data-test=nav-today]').click();
            appPage.verifyTitle('Today');
            cy.get('[data-test=nav-today]').click();
            cy.get('[data-test=pad-bring-front]').should('not.exist');

            cy.get('[data-test=nav-notes]').click();
            appPage.verifyTitle('Notes');
            cy.get('[data-test=pad-rim-right]').click({ force: true });
            cy.get('[data-test=pad-bring-front]').click();
            cy.get('[data-test=pad-bring-front]').should('not.exist');
            cy.get('[data-test=pad-rim-left]').click({ force: true });
            cy.get('[data-test=pad-bring-front]').should('be.visible');
            cy.get('[data-test=pad-rim-left]').click({ force: true });
            cy.get('[data-test=pad-bring-front]').should('not.exist');
            cy.viewport(1280, 800);
            cy.get('[data-test=spine-ribbon]').should('be.visible');
        },
    );
});
