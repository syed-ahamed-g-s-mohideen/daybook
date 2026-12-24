import appPage from '@support/pages/appPage/appPage';
import { TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Navigation', () => {
    const PAGES = [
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
});
