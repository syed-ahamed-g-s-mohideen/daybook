import accountsPage from '@support/pages/accountsPage/accountsPage';
import appPage from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import overviewPage from '@support/pages/overviewPage/overviewPage';
import settingsPage from '@support/pages/settingsPage/settingsPage';
import tasksPage from '@support/pages/tasksPage/tasksPage';
import todayPage from '@support/pages/todayPage/todayPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';
import { seed, seedAccount } from '@support/utils/api';
import { NEXT_DAY, NOW, TODAY } from '@support/utils/dates';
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
        appPage.checkPage({ error: 'Temporary outage' });
        appPage.retry();
        appPage.checkPage({ error: false });

        failRequest('GET', '/api/todos', 'Todos unavailable');
        cy.reload();
        appPage.checkPage({ error: 'Todos unavailable' });
    });

    /**
     * Test Description: Verifies plain-language error messages for network failures, non-JSON responses, empty 500 bodies, and failed saves.
     */
    it('Reports plain-language API errors when actions or settings fail', TEST_TAG_REGRESSION, () => {
        appPage.visit('/');
        todayPage.checkToday({ isEmpty: true });

        cy.intercept({ method: 'POST', pathname: '/api/data/sample' }, { forceNetworkError: true });
        todayPage.configureToday({ sample: true, isSaved: false });
        appPage.checkPage({ error: 'Cannot reach the server. Check your connection and try again.' });

        cy.intercept({ method: 'POST', pathname: '/api/data/sample' }, { statusCode: 502, body: '<html>Bad</html>' });
        todayPage.configureToday({ sample: true, isSaved: false });
        appPage.checkPage({ error: 'The server could not answer (502)' });

        cy.intercept({ method: 'POST', pathname: '/api/data/sample' }, { statusCode: 500, body: {} });
        todayPage.configureToday({ sample: true, isSaved: false });
        appPage.checkPage({ error: 'The server could not answer (500)' });

        failRequest('PUT', '/api/settings', 'Settings save failed');
        settingsPage.configureSettings({ currency: 'USD' });
        appPage.checkPage({ error: 'Settings save failed' });

        failRequest('POST', '/api/todos', 'Cannot create');
        tasksPage.addTask({ title: 'Will fail' }, { submit: { heading: 'New Task', error: 'Cannot create' } });
        modalPage.checkTaskForm({ title: 'Will fail' });
        modalPage.dismiss({ by: 'cancel', discard: true });
    });

    /**
     * Test Description: Holds an initial /api/todos request and verifies the page renders cleanly without crashing until the response arrives.
     */
    it('Loads cleanly without premature crash during a slow response', TEST_TAG_REGRESSION, () => {
        const release = holdRequest('GET', '/api/todos');

        appPage.visit('/');
        appPage.checkChapter('today', 'Today');
        appPage.checkPage({ error: false });
        release();

        verifyOneRequestHeld();
        todayPage.checkToday({ isEmpty: true });
    });
});

const LISTS = [
    { name: 'tasks', path: '/', address: '/api/todos', empty: 'No open tasks' },
    { name: 'to-do page', path: '/tasks', address: '/api/todos', empty: 'No open tasks' },
    { name: 'checklists', path: '/checklists', address: '/api/checklists', empty: 'No checklists yet' },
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

            appPage.checkPage({ part: 'loading', hidden: [empty] });
            release();

            appPage.checkPage({ part: 'ready', shown: [empty] });
        });

        /**
         * Test Description: Fails one list and verifies that the page says so, does not call it empty, and loads it on retry.
         */
        it(`Does not call the ${name} empty when they cannot be loaded`, TEST_TAG_REGRESSION, () => {
            failOnce('GET', address, 'Out of order');
            appPage.visit(path);

            appPage.checkPage({ part: 'failed', error: 'Out of order', hidden: [empty] });
            appPage.retry({ of: 'part' });

            appPage.checkPage({ shown: [empty], error: false, part: 'ready' });
        });
    });

    /**
     * Test Description: Fails the notes and verifies that the tasks and the totals of Today still show.
     */
    it('Shows everything else when one list fails', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'Still here', due: TODAY, priority: 'normal', done: false });
        failRequest('GET', '/api/notes', 'Notes unavailable');
        appPage.visit('/');

        appPage.checkPage({ error: 'Notes unavailable' });
        todayPage.checkSection('tasks', { count: 1, text: 'Still here' });
        todayPage.checkToday({ spent: '₹0.00', received: '₹0.00' });
    });

    /**
     * Test Description: Holds the notes back in an empty journal and verifies that sample data is offered only once everything has loaded.
     */
    it('Offers sample data only once everything has loaded', TEST_TAG_REGRESSION, () => {
        const release = holdRequest('GET', '/api/notes');
        appPage.visit('/');
        todayPage.checkSection('tasks', { text: 'No open tasks' });
        todayPage.checkToday({ isEmpty: false });

        release();
        todayPage.checkToday({ isEmpty: true });
    });

    /**
     * Test Description: Holds the events back and verifies that the coming dates, which load on their own, are listed.
     */
    it('Lists what is coming before the events themselves have loaded', TEST_TAG_REGRESSION, () => {
        seed('events', { title: 'Dentist', start: TODAY, repeat: 'none' });
        const release = holdRequest('GET', '/api/events');
        appPage.visit('/schedule');

        appPage.checkPage({ shown: ['Dentist'] });
        release();
        appPage.checkPage({ part: 'ready', shown: ['Dentist'] });
    });

    /**
     * Test Description: Holds the saved currency back and verifies that no amount is shown in another one.
     */
    it('Shows amounts only once the currency is known', TEST_TAG_REGRESSION, () => {
        cy.request('PUT', '/api/settings', { currency: 'USD' });
        seedAccount('Bank', 100_000);
        const release = holdRequest('GET', '/api/settings');
        appPage.visit('/money');

        accountsPage.checkAccounts({ count: 1, accounts: [{ name: 'Bank' }] });
        appPage.checkPage({ hidden: ['₹', '1,000.00'] });
        release();
        accountsPage.checkAccounts({ count: 1, accounts: [{ name: 'Bank', balance: '$1,000.00' }] });
    });

    /**
     * Test Description: Holds the accounts back and verifies that the transaction form waits for them, since it would offer to make a new one.
     */
    it('Opens the transaction form once the accounts have loaded', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000);
        const release = holdRequest('GET', '/api/accounts');
        appPage.visit('/money');
        transactionsPage.addTransaction({}, { submit: false });
        modalPage.checkDialog({ isOpen: false });

        release();
        modalPage.checkDialog({ heading: 'New Transaction' });
        modalPage.checkTransactionForm({ account: 'Bank' });
    });

    /**
     * Test Description: Fails the accounts and verifies that the transaction form says why it does not open.
     */
    it('Does not open the transaction form without the accounts', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000);
        failOnce('GET', '/api/accounts', 'Accounts unavailable');
        appPage.visit('/money');
        appPage.checkPage({ error: 'Accounts unavailable' });

        transactionsPage.addTransaction({}, { submit: false });
        appPage.checkPage({ error: 'Your accounts could not be loaded. Press Retry, then try again.' });
        modalPage.checkDialog({ isOpen: false });

        appPage.retry();
        accountsPage.checkAccounts({ count: 1, accounts: [{ name: 'Bank', balance: '₹1,000.00' }] });
        transactionsPage.addTransaction({}, { submit: false });
        modalPage.checkDialog({ heading: 'New Transaction' });
        modalPage.checkTransactionForm({ account: 'Bank' });
    });

    /**
     * Test Description: Holds the accounts back and verifies that a transfer is listed before their names are known.
     */
    it('Lists a transfer before the names of its accounts are known', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000).then(({ id: accountId }) => {
            seedAccount('Wallet').then(({ id: toAccountId }) => {
                const entry = { date: TODAY, kind: 'transfer', amount: 5_000, category: 'other', note: 'Cash' };
                seed('transactions', { ...entry, accountId, toAccountId });
            });
        });
        const release = holdRequest('GET', '/api/accounts');
        appPage.visit('/money');

        transactionsPage.checkLedger({ count: 1, text: 'Account → Account' });
        release();
        transactionsPage.checkLedger({ text: 'Bank → Wallet' });
    });
});

describe('Data that has changed since it was loaded', () => {
    /**
     * Test Description: Lets the reload after a first change arrive after the reload of a second one and verifies that the old list does not come back.
     */
    it('Ignores an answer that is older than the last one', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'First', priority: 'high', done: false }).then(() => {
            seed('todos', { title: 'Second', priority: 'low', done: false }).then((second) => {
                appPage.visit('/tasks');
                tasksPage.checkTasks({ count: 2 });
                const releaseOld = holdFirst('GET', '/api/todos', { statusCode: 200, body: [second] });

                tasksPage.configureTasks({ remove: ['First'], isSaved: false });
                tasksPage.configureTasks({ remove: ['Second'], isSaved: false });
                tasksPage.checkTasks({ count: 0 });
                releaseOld();

                tasksPage.checkTasks({ count: 0 });
            });
        });
    });

    /**
     * Test Description: Lets the reload after a first change fail after a second one has succeeded, and verifies that no error shows.
     */
    it('Ignores a failure that is older than the last answer', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'First', priority: 'high', done: false }).then(() => {
            seed('todos', { title: 'Second', priority: 'low', done: false }).then(() => {
                appPage.visit('/tasks');
                tasksPage.checkTasks({ count: 2 });
                const releaseOld = holdFirst('GET', '/api/todos', { statusCode: 500, body: { error: 'Too late' } });

                tasksPage.configureTasks({ remove: ['First'], isSaved: false });
                tasksPage.configureTasks({ remove: ['Second'], isSaved: false });
                tasksPage.checkTasks({ count: 0 });
                releaseOld();

                appPage.checkPage({ error: false });
                tasksPage.checkTasks({ count: 0 });
            });
        });
    });

    /**
     * Test Description: Fails a later load and verifies that what was there before stays on the page.
     */
    it('Keeps what has loaded when a later load fails', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'Still here', priority: 'normal', done: false });
        appPage.visit('/tasks');
        tasksPage.checkTasks({ count: 1 });
        failOnce('GET', '/api/todos', 'Out of order');

        returnToWindow();

        appPage.checkPage({ error: 'Out of order' });
        tasksPage.checkTasks({ count: 1, text: 'Still here' });
    });

    /**
     * Test Description: Deletes accounts that are in use as a filter and as a choice in a form, in another window, and verifies that the page moves on.
     */
    it('Notices that another window has deleted the chosen account', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000);
        seedAccount('Old wallet', 5_000).then(({ id }) => {
            appPage.visit('/dashboard');
            overviewPage.configureOverview({ account: 'Old wallet' });
            overviewPage.checkSummary({ netWorth: '₹50.00' });
            cy.request('DELETE', `/api/accounts/${id}`);
            returnToWindow();
            overviewPage.checkSummary({ netWorth: '₹1,000.00' });
        });

        seedAccount('Old card', 5_000).then(({ id }) => {
            returnToWindow();
            overviewPage.checkSummary({ accounts: [{ name: 'Old card', balance: '₹50.00' }] });
            appPage.goTo('money');
            transactionsPage.addTransaction({ account: 'Old card' }, { submit: false });
            cy.request('DELETE', `/api/accounts/${id}`);
            returnToWindow();
            modalPage.checkTransactionForm({ account: 'Choose one' });
        });
    });

    /**
     * Test Description: Adds a task in another window and verifies that it shows when the person comes back to this one.
     */
    it('Loads again when the person comes back to the window', TEST_TAG_SMOKE, () => {
        appPage.visit('/tasks');
        tasksPage.checkTasks({ text: 'No open tasks' });
        seed('todos', { title: 'From the other window', priority: 'normal', done: false });

        returnToWindow();

        tasksPage.checkTasks({ count: 1, text: 'From the other window' });
    });

    /**
     * Test Description: Deletes a task that another window has deleted already and verifies that it leaves the list and the page says why.
     */
    it('Loads again after a refused change', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'Gone already', priority: 'normal', done: false }).then(({ id }) => {
            appPage.visit('/tasks');
            tasksPage.checkTasks({ count: 1 });
            cy.request('DELETE', `/api/todos/${id}`);

            tasksPage.configureTasks({ remove: ['Gone already'] });
        });

        appPage.checkPage({ error: 'No such item' });
        tasksPage.checkTasks({ count: 0 });
    });

    /**
     * Test Description: Leaves the page open over midnight and verifies that it shows the events of the new day by itself.
     */
    it('Turns to the new day when the page stays open overnight', TEST_TAG_REGRESSION, () => {
        seed('events', { title: 'Tomorrow only', start: '2026-01-16', repeat: 'none' });
        cy.clock().invoke('restore');
        cy.clock(NOW, ['Date', 'setInterval', 'clearInterval']);
        appPage.visit('/');
        todayPage.checkSection('schedule', { text: 'No events scheduled.' });

        cy.clock().invoke('setSystemTime', NEXT_DAY);
        cy.tick(60_000);

        todayPage.checkSection('schedule', { text: 'Tomorrow only' });
    });
});
