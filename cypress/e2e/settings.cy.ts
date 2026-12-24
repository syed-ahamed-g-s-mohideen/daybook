import accountsPage from '@support/pages/accountsPage/accountsPage';
import overviewPage from '@support/pages/overviewPage/overviewPage';
import settingsPage from '@support/pages/settingsPage/settingsPage';
import todayPage from '@support/pages/todayPage/todayPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';
import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { failRequest, returnToWindow } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Settings', () => {
    /**
     * Test Description: Changes the currency and verifies the amounts of every money view and after a reload.
     */
    it('Shows every page in the chosen currency', TEST_TAG_SMOKE, () => {
        seedAccount('Bank', 200_000).then(({ id: accountId }) => {
            seed('transactions', {
                date: TODAY,
                kind: 'expense',
                amount: 123_456,
                accountId,
                category: 'food',
                note: 'Feast',
            });
        });

        // The saved currency must arrive before another is picked.
        cy.intercept({ method: 'GET', pathname: '/api/settings' }).as('settings');
        settingsPage.open();
        cy.wait('@settings');
        settingsPage.verifyCurrency('INR');
        settingsPage.chooseCurrency('USD');
        settingsPage.verifyStatus('Currency saved');

        accountsPage.open();
        accountsPage.verifyAccount('Bank', 'bank', '$765.44');
        transactionsPage.open();
        transactionsPage.verifyRows([{ name: 'Feast', detail: `${TODAY} - Bank`, amount: '-$1,234.56' }]);
        overviewPage.open();
        overviewPage.verifyTotals({ income: '$0.00', expense: '$1,234.56', net: '-$1,234.56', toPay: '$0.00' });
        todayPage.open();
        todayPage.verifyTotals('$1,234.56', '$0.00');

        cy.reload();
        todayPage.verifyTotals('$1,234.56', '$0.00');
        settingsPage.open();
        settingsPage.verifyCurrency('USD');
    });

    const formats = [
        { currency: 'INR', shown: '₹12,34,567.89' },
        { currency: 'USD', shown: '$1,234,567.89' },
        { currency: 'EUR', shown: '€1,234,567.89' },
        { currency: 'GBP', shown: '£1,234,567.89' },
    ];

    formats.forEach(({ currency, shown }) => {
        /**
         * Test Description: Verifies the symbol and digit grouping of a saved currency.
         */
        it(`Groups a large amount the ${currency} way`, TEST_TAG_REGRESSION, () => {
            cy.request('PUT', '/api/settings', { currency });
            seedAccount('Bank', 123_456_789);

            accountsPage.open();
            accountsPage.verifyAccount('Bank', 'bank', shown);
        });
    });

    /**
     * Test Description: Cancels the deletion and verifies that the accounts and balances are still there.
     */
    it('Keeps everything when deleting is cancelled', TEST_TAG_REGRESSION, () => {
        cy.request('POST', `/api/data/sample?date=${TODAY}`);

        settingsPage.open();
        settingsPage.deleteEverything(false);
        settingsPage.verifyStatus('');

        accountsPage.open();
        accountsPage.verifyAccount('Bank', 'bank', '₹1,07,700.00');
        accountsPage.verifyAccount('Cash', 'cash', '₹1,550.00');
    });

    /**
     * Test Description: Confirms the replacement and verifies that only the sample accounts are left.
     */
    it('Replaces the data with the sample when confirmed', TEST_TAG_REGRESSION, () => {
        seedAccount('Mine');

        settingsPage.open();
        settingsPage.loadSample(true);
        settingsPage.verifyStatus('Sample data loaded');

        accountsPage.open();
        accountsPage.verifyCount(2);
        accountsPage.verifyAccount('Bank', 'bank', '₹1,07,700.00');
    });

    /**
     * Test Description: Cancels the replacement and verifies that the account is still the only one.
     */
    it('Keeps the data when the sample is declined', TEST_TAG_REGRESSION, () => {
        seedAccount('Mine');

        settingsPage.open();
        settingsPage.loadSample(false);
        settingsPage.verifyStatus('');

        accountsPage.open();
        accountsPage.verifyCount(1);
        accountsPage.verifyAccount('Mine', 'bank', '₹0.00');
    });

    /**
     * Test Description: Deletes everything and verifies that every list is empty.
     */
    it('Deletes everything when confirmed', TEST_TAG_SMOKE, () => {
        cy.request('POST', `/api/data/sample?date=${TODAY}`);

        settingsPage.open();
        settingsPage.deleteEverything(true);
        settingsPage.verifyStatus('Everything was deleted');

        ['notes', 'todos', 'checklists', 'events', 'accounts', 'transactions', 'recurring'].forEach((list) => {
            cy.request(`/api/${list}`).its('body').should('have.length', 0);
        });
        todayPage.open();
        todayPage.verifyWelcome(true);
    });

    /**
     * Test Description: Changes the currency in another window and verifies that coming back shows it.
     */
    it('Shows a currency chosen in another window when returned to', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 200_000);
        accountsPage.open();
        accountsPage.verifyAccount('Bank', 'bank', '₹2,000.00');
        cy.request('PUT', '/api/settings', { currency: 'USD' });

        returnToWindow();

        accountsPage.verifyAccount('Bank', 'bank', '$2,000.00');
    });

    /**
     * Test Description: Fails the save of the currency and verifies the message and that the currency stays.
     */
    it('Keeps the currency when it cannot be saved', TEST_TAG_REGRESSION, () => {
        failRequest('PUT', '/api/settings', 'Could not save the currency');
        cy.intercept({ method: 'GET', pathname: '/api/settings' }).as('settings');

        settingsPage.open();
        cy.wait('@settings');
        settingsPage.chooseCurrency('EUR');
        settingsPage.verifyError('Could not save the currency');
        settingsPage.verifyStatus('');
        settingsPage.verifyCurrency('INR');
    });
});
