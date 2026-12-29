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
});
