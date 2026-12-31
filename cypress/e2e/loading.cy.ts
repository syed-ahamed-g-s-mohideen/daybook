import accountsPage from '@support/pages/accountsPage/accountsPage';
import appPage from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import settingsPage from '@support/pages/settingsPage/settingsPage';
import tasksPage from '@support/pages/tasksPage/tasksPage';
import todayPage from '@support/pages/todayPage/todayPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';
import { seed, seedAccount } from '@support/utils/api';
import { NEXT_DAY, NOW } from '@support/utils/dates';
import {
    failOnce,
    failRequest,
    holdFirst,
    holdRequest,
    returnToWindow,
    verifyOneRequestHeld,
} from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Loading & API Errors', () => {
    /**
     * Test Description: Displays the inline error banner when /api/today fails and recovers when Retry is clicked.
     */
    it('Shows API error banner on /api/today failure and recovers on retry', TEST_TAG_REGRESSION, () => {
        cy.intercept(
            { method: 'GET', pathname: '/api/today', times: 1 },
            { statusCode: 500, body: { error: 'Temporary outage' } },
        );
        appPage.visit('/');
        appPage.verifyError('Temporary outage');
        appPage.clickRetry();
        appPage.verifyError();

        failRequest('GET', '/api/todos', 'Todos unavailable');
        cy.reload();
        appPage.verifyError('Todos unavailable');
    });

    /**
     * Test Description: Verifies plain-language error messages for network failures, non-JSON responses, empty 500 bodies, and failed saves.
     */
    it('Reports plain-language API errors when actions or settings fail', TEST_TAG_REGRESSION, () => {
        todayPage.open();
        todayPage.verifyEmptyBanner(true);

        cy.intercept({ method: 'POST', pathname: '/api/data/sample' }, { forceNetworkError: true });
        todayPage.loadSample();
        appPage.verifyError('Cannot reach the server. Check your connection and try again.');

        cy.intercept({ method: 'POST', pathname: '/api/data/sample' }, { statusCode: 502, body: '<html>Bad</html>' });
        todayPage.loadSample();
        appPage.verifyError('The server could not answer (502)');

        cy.intercept({ method: 'POST', pathname: '/api/data/sample' }, { statusCode: 500, body: {} });
        todayPage.loadSample();
        appPage.verifyError('The server could not answer (500)');

        failRequest('PUT', '/api/settings', 'Settings save failed');
        settingsPage.chooseCurrency('USD');
        appPage.verifyError('Settings save failed');

        failRequest('POST', '/api/todos', 'Cannot create');
        todayPage.openModal('task');
        modalPage.fillTask({ title: 'Will fail' });
        modalPage.submit();
        modalPage.verifyError('Cannot create');
        modalPage.cancel();
        appPage.answerQuestion('yes');
        modalPage.verifyClosed();
    });

    /**
     * Test Description: Holds an initial /api/todos request and verifies the page renders cleanly without crashing until the response arrives.
     */
    it('Loads cleanly without premature crash during a slow response', TEST_TAG_REGRESSION, () => {
        const release = holdRequest('GET', '/api/todos');

        appPage.visit('/');
        appPage.verifyChapter('today', 'Today');
        appPage.verifyError();
        release();

        verifyOneRequestHeld();
        todayPage.verifyEmptyBanner(true);
    });
});

const LISTS = [
    { name: 'tasks', path: '/', address: '/api/todos', empty: 'No open tasks' },
    { name: 'bills', path: '/', address: '/api/recurring', empty: 'No recurring bills' },
    { name: 'accounts', path: '/dashboard', address: '/api/accounts', empty: 'No accounts yet' },
    { name: 'coming events', path: '/schedule', address: '/api/agenda', empty: 'No upcoming events' },
    { name: 'repeating events', path: '/schedule', address: '/api/events', empty: 'No recurring events' },
    { name: 'notes', path: '/notes', address: '/api/notes', empty: 'All your notes are pinned' },
    { name: 'ledger', path: '/money', address: '/api/transactions', empty: 'No entries' },
];

describe('Lists that have not loaded', () => {
    LISTS.forEach(({ name, path, address, empty }) => {
        /**
         * Test Description: Holds one list back and verifies that the page does not call it empty before it knows.
         */
        it(`Does not call the ${name} empty before they have loaded`, TEST_TAG_REGRESSION, () => {
            const release = holdRequest('GET', address);
            appPage.visit(path);

            appPage.verifyPart('loading');
            appPage.verifyText(empty, false);
            release();

            appPage.verifyText(empty, true);
            appPage.verifyPart('ready');
        });

        /**
         * Test Description: Fails one list and verifies that the page says so, does not call it empty, and loads it on retry.
         */
        it(`Does not call the ${name} empty when they cannot be loaded`, TEST_TAG_REGRESSION, () => {
            failOnce('GET', address, 'Out of order');
            appPage.visit(path);

            appPage.verifyPart('failed');
            appPage.verifyError('Out of order');
            appPage.verifyText(empty, false);
            appPage.retryPart();

            appPage.verifyText(empty, true);
            appPage.verifyError();
        });
    });

    /**
     * Test Description: Fails the notes and verifies that the tasks and the totals of Today still show.
     */
    it('Shows everything else when one list fails', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'Still here', priority: 'normal', done: false });
        failRequest('GET', '/api/notes', 'Notes unavailable');
        todayPage.open();

        appPage.verifyError('Notes unavailable');
        tasksPage.verifyTasks({ count: 1, text: 'Still here' });
        todayPage.verifyKpis({ spent: '₹0.00', received: '₹0.00' });
    });

    /**
     * Test Description: Holds the notes back in an empty journal and verifies that sample data is offered only once everything has loaded.
     */
    it('Offers sample data only once everything has loaded', TEST_TAG_REGRESSION, () => {
        const release = holdRequest('GET', '/api/notes');
        todayPage.open();
        todayPage.verifySection('tasks', { text: 'No open tasks' });
        todayPage.verifyEmptyBanner(false);

        release();
        todayPage.verifyEmptyBanner(true);
    });

    /**
     * Test Description: Holds the saved currency back and verifies that no amount is shown in another one.
     */
    it('Shows amounts only once the currency is known', TEST_TAG_REGRESSION, () => {
        cy.request('PUT', '/api/settings', { currency: 'USD' });
        seedAccount('Bank', 100_000);
        const release = holdRequest('GET', '/api/settings');
        accountsPage.open();

        accountsPage.verifyAccounts({ count: 1, text: 'Bank' });
        appPage.verifyText('₹', false);
        release();
        accountsPage.verifyAccounts({ text: '$1,000.00' });
    });

    /**
     * Test Description: Holds the accounts back and verifies that a transaction cannot be started, since the form would make a new account.
     */
    it('Does not open the transaction form before the accounts have loaded', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000);
        const release = holdRequest('GET', '/api/accounts');
        transactionsPage.open();
        transactionsPage.openModal('tx');

        appPage.verifyError('Your accounts have not loaded yet. Try again in a moment.');
        modalPage.verifyClosed();
        release();
        accountsPage.verifyAccounts({ count: 1 });
        transactionsPage.openModal('tx');
        modalPage.verifyOpen('New Transaction');
    });
});

describe('Data that has changed since it was loaded', () => {
    /**
     * Test Description: Lets the reload after a first change arrive after the reload of a second one and verifies that the old list does not come back.
     */
    it('Ignores an answer that is older than the last one', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'First', priority: 'high', done: false }).then((first) => {
            seed('todos', { title: 'Second', priority: 'low', done: false }).then((second) => {
                tasksPage.open();
                tasksPage.verifyTasks({ count: 2 });
                const releaseOld = holdFirst('GET', '/api/todos', { statusCode: 200, body: [second] });

                tasksPage.delete(first.id);
                tasksPage.delete(second.id);
                tasksPage.verifyTasks({ count: 0 });
                releaseOld();

                tasksPage.verifyTasks({ count: 0 });
            });
        });
    });

    /**
     * Test Description: Adds a task in another window and verifies that it shows when the person comes back to this one.
     */
    it('Loads again when the person comes back to the window', TEST_TAG_SMOKE, () => {
        tasksPage.open();
        tasksPage.verifyTasks({ text: 'No open tasks' });
        seed('todos', { title: 'From the other window', priority: 'normal', done: false });

        returnToWindow();

        tasksPage.verifyTasks({ count: 1, text: 'From the other window' });
    });

    /**
     * Test Description: Deletes a task that another window has deleted already and verifies that it leaves the list and the page says why.
     */
    it('Loads again after a refused change', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'Gone already', priority: 'normal', done: false }).then(({ id }) => {
            tasksPage.open();
            tasksPage.verifyTasks({ count: 1 });
            cy.request('DELETE', `/api/todos/${id}`);

            tasksPage.delete(id);
        });

        appPage.verifyError('No such item');
        tasksPage.verifyTasks({ count: 0 });
    });

    /**
     * Test Description: Leaves the page open over midnight and verifies that it shows the events of the new day by itself.
     */
    it('Turns to the new day when the page stays open overnight', TEST_TAG_REGRESSION, () => {
        seed('events', { title: 'Tomorrow only', start: '2026-01-16', repeat: 'none' });
        cy.clock().invoke('restore');
        cy.clock(NOW, ['Date', 'setInterval', 'clearInterval']);
        todayPage.open();
        todayPage.verifySection('schedule', { text: 'No events scheduled.' });

        cy.clock().invoke('setSystemTime', NEXT_DAY);
        cy.tick(60_000);

        todayPage.verifySection('schedule', { text: 'Tomorrow only' });
    });
});
