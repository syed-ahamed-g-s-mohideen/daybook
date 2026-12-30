import appPage from '@support/pages/appPage/appPage';
import overviewPage from '@support/pages/overviewPage/overviewPage';
import { seedAccount } from '@support/utils/api';
import { failRequest, holdRequest } from '@support/utils/network';
import { TEST_TAG_REGRESSION } from '@support/utils/tags';

describe('While a page is loading', () => {
    const lists = [
        { page: 'Schedule', path: '/schedule', api: '/api/agenda', empty: 'Nothing is planned.' },
        { page: 'To-do', path: '/tasks', api: '/api/todos', empty: 'No tasks to show.' },
        { page: 'Checklists', path: '/checklists', api: '/api/checklists', empty: 'No checklists yet.' },
        { page: 'Notes', path: '/notes', api: '/api/notes', empty: 'No notes to show.' },
        {
            page: 'Transactions',
            path: '/money/transactions',
            api: '/api/transactions',
            empty: 'No transactions in this month.',
        },
        { page: 'Recurring', path: '/money/recurring', api: '/api/recurring', empty: 'No recurring payments yet.' },
        {
            page: 'Accounts',
            path: '/money/accounts',
            api: '/api/accounts',
            empty: 'Add an account to start recording money.',
        },
    ];

    lists.forEach(({ page, path, api, empty }) => {
        /**
         * Test Description: Holds the list back and verifies that the page does not call it empty before it knows.
         */
        it(`Does not call ${page} empty before it has loaded`, TEST_TAG_REGRESSION, () => {
            const release = holdRequest('GET', api);

            appPage.visit(path);
            appPage.verifyNoEmptyMessage();
            release();

            appPage.verifyEmptyMessage(empty);
        });

        /**
         * Test Description: Fails the list and verifies that the page does not call it empty.
         */
        it(`Does not call ${page} empty when it cannot be loaded`, TEST_TAG_REGRESSION, () => {
            failRequest('GET', api, 'Could not load');

            appPage.visit(path);
            appPage.verifyTitle(page);
            appPage.verifyError('Could not load');

            appPage.verifyNoEmptyMessage();
        });
    });

    /**
     * Test Description: Holds the month and the year back and verifies that the overview claims nothing.
     */
    it('Claims nothing about money before the overview has loaded', TEST_TAG_REGRESSION, () => {
        const release = holdRequest('GET', '/api/summary/*');

        overviewPage.open();
        overviewPage.verifyNothingClaimed();
        release();

        overviewPage.verifyRecurringCost('₹0.00', '₹0.00');
    });

    /**
     * Test Description: Holds the saved currency back and verifies that no amount is shown in another one.
     */
    it('Shows amounts only once the currency is known', TEST_TAG_REGRESSION, () => {
        cy.request('PUT', '/api/settings', { currency: 'USD' });
        seedAccount('Bank', 100_000);
        const release = holdRequest('GET', '/api/settings');

        appPage.visit('/money/accounts');
        appPage.verifyPageNotDrawn();
        release();

        appPage.verifyAmountShown('$1,000.00');
    });

    /**
     * Test Description: Fails only the saved currency and verifies that the page says so and still works.
     */
    it('Says so when the currency cannot be read', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/settings', 'Something went wrong');

        appPage.visit('/money/accounts');

        appPage.verifyCurrencyWarning('Your currency could not be read, so amounts are shown in rupees.');
        appPage.verifyTitle('Accounts');
    });
});
