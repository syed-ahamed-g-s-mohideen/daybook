import accountsPage from '@support/pages/accountsPage/accountsPage';
import todayPage from '@support/pages/todayPage/todayPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';
import { seed, seedAccount } from '@support/utils/api';
import { NEXT_DAY, TODAY } from '@support/utils/dates';
import { failRequest, holdRequest, returnToWindow, verifyOneRequestHeld } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Today', () => {
    /**
     * Test Description: Loads the sample data, pays the coming payment and completes the due task.
     */
    it('Shows what needs attention after sample data is loaded', TEST_TAG_SMOKE, () => {
        todayPage.open();
        todayPage.verifyWelcome(true);
        todayPage.verifyNothingDue();
        todayPage.verifyTotals('₹0.00', '₹0.00');

        // --- Step 1: Load the sample data ---
        todayPage.loadSample();
        todayPage.verifyWelcome(false);
        todayPage.verifyTotals('₹2,750.00', '₹60,000.00');
        todayPage.verifyTasks([`Renew the bike insurance ${TODAY}`]);
        todayPage.verifyEvents(['09:30Team stand-up']);
        todayPage.verifyPayments(['Music 2026-01-21₹1,199.00Mark paid']);

        // --- Step 2: Pay the coming payment ---
        todayPage.markPaid('Music');
        todayPage.verifyTotals('₹3,949.00', '₹60,000.00');
        todayPage.verifyNoPayments();

        // --- Step 3: Complete the due task ---
        todayPage.completeTask('Renew the bike insurance');
        todayPage.verifyTasks([]);
    });

    /**
     * Test Description: Verifies that only open tasks due today or earlier are listed.
     */
    it('Lists overdue and due tasks only', TEST_TAG_REGRESSION, () => {
        const tasks = [
            { title: 'Overdue', due: '2026-01-14', done: false },
            { title: 'Due today', due: TODAY, done: false },
            { title: 'Due tomorrow', due: '2026-01-16', done: false },
            { title: 'No date', done: false },
            { title: 'Finished', due: '2026-01-14', done: true },
        ];

        tasks.forEach((task) => seed('todos', { ...task, priority: 'normal' }));

        todayPage.open();
        todayPage.verifyTasks(['Overdue 2026-01-14', `Due today ${TODAY}`]);
    });

    /**
     * Test Description: Verifies which repeating events fall on today, in time order with all-day first.
     */
    it('Lists the events that fall today', TEST_TAG_REGRESSION, () => {
        const events = [
            { title: 'Yearly', start: '2024-01-15', repeat: 'yearly', time: '18:00' },
            { title: 'Daily', start: '2026-01-01', repeat: 'daily', time: '08:00' },
            { title: 'Monthly', start: '2025-12-15', repeat: 'monthly', time: '12:00' },
            { title: 'Thursdays', start: '2026-01-08', repeat: 'weekly', time: '10:00' },
            { title: 'Holiday', start: TODAY, repeat: 'none' },
            { title: 'Fridays', start: '2026-01-09', repeat: 'weekly' },
            { title: 'Sixteenth', start: '2025-12-16', repeat: 'monthly' },
            { title: 'Ended', start: '2026-01-01', repeat: 'daily', end: '2026-01-14' },
            { title: 'Not started', start: '2026-01-16', repeat: 'daily' },
        ];

        events.forEach((event) => seed('events', event));

        todayPage.open();
        todayPage.verifyEvents(['All dayHoliday', '08:00Daily', '10:00Thursdays', '12:00Monthly', '18:00Yearly']);
    });

    /**
     * Test Description: Verifies the edges of the 7-day window and that a paid date is left out.
     */
    it('Lists unpaid payments of the next 7 days', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank').then(({ id: accountId }) => {
            const yearly = { kind: 'expense', amount: 1_000, accountId, category: 'other', every: 'yearly' };

            seed('recurring', { ...yearly, name: 'Yesterday', start: '2026-01-14' });
            seed('recurring', { ...yearly, name: 'Today', start: TODAY });
            seed('recurring', { ...yearly, name: 'Seventh day', start: '2026-01-22' });
            seed('recurring', { ...yearly, name: 'Eighth day', start: '2026-01-23' });
            seed('recurring', { ...yearly, name: 'Paid', start: '2026-01-18' }).then(({ id }) => {
                seed('transactions', {
                    date: TODAY,
                    kind: 'expense',
                    amount: 1_000,
                    accountId,
                    category: 'other',
                    note: 'Paid',
                    recurringId: id,
                    due: '2026-01-18',
                });
            });
        });

        todayPage.open();
        todayPage.verifyPayments(['Today 2026-01-15₹10.00Mark paid', 'Seventh day 2026-01-22₹10.00Mark paid']);
    });

    /**
     * Test Description: Lists an unpaid bill past its due date and removes it when marked paid.
     */
    it('Lists overdue payments and lets them be marked paid', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank').then(({ id: accountId }) => {
            seed('recurring', {
                name: 'Rent',
                kind: 'expense',
                amount: 100_000,
                accountId,
                category: 'rent',
                every: 'monthly',
                start: '2026-01-05',
                end: '2026-01-31',
            });
        });

        todayPage.open();
        todayPage.verifyOverduePayments(['Rent 2026-01-05₹1,000.00Mark paid']);
        todayPage.markOverduePaid('Rent');
        todayPage.verifyNoOverduePayments();
        todayPage.verifyTotals('₹1,000.00', '₹0.00');
    });

    /**
     * Test Description: Marks a future payment paid and verifies the transaction and balance it creates.
     */
    it('Records a payment marked paid as a purchase made today', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 500_000).then(({ id: accountId }) => {
            seed('recurring', {
                name: 'Rent',
                kind: 'expense',
                amount: 100_000,
                accountId,
                category: 'rent',
                every: 'monthly',
                start: '2026-01-20',
            });
        });

        todayPage.open();
        todayPage.markPaid('Rent');
        todayPage.verifyNoPayments();
        todayPage.verifyTotals('₹1,000.00', '₹0.00');

        transactionsPage.open();
        transactionsPage.verifyRows([{ name: 'Rent', detail: `${TODAY} - Bank`, amount: '-₹1,000.00' }]);
        accountsPage.open();
        accountsPage.verifyAccount('Bank', 'Bank', '₹4,000.00');
    });

    /**
     * Test Description: Presses Mark paid twice while the first save is slow and verifies one payment.
     */
    it('Records one payment when Mark paid is pressed twice', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank').then(({ id: accountId }) => {
            const rent = { name: 'Rent', kind: 'expense', amount: 100_000, category: 'rent', every: 'monthly' };

            seed('recurring', { ...rent, accountId, start: TODAY });
        });
        const release = holdRequest('POST', '/api/transactions');

        todayPage.open();
        todayPage.markPaidTwice('Rent');
        release();

        todayPage.verifyNoPayments();
        todayPage.verifyTotals('₹1,000.00', '₹0.00');
        todayPage.verifyNoError();
        verifyOneRequestHeld();
    });

    /**
     * Test Description: Presses "Load sample data" twice and verifies that it is loaded once.
     */
    it('Loads the sample data once when pressed twice', TEST_TAG_REGRESSION, () => {
        const release = holdRequest('POST', '/api/data/sample');

        todayPage.open();
        todayPage.loadSampleTwice();
        release();

        todayPage.verifyWelcome(false);
        verifyOneRequestHeld();
    });

    /**
     * Test Description: Pays a bill in another window, then presses Mark paid here and verifies the reason
     * and that the bill leaves the list.
     */
    it('Drops a payment that was already made elsewhere', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank').then(({ id: accountId }) => {
            const rent = { name: 'Rent', kind: 'expense', amount: 100_000, accountId, category: 'rent' };

            seed('recurring', { ...rent, every: 'monthly', start: TODAY }).then(({ id }) => {
                todayPage.open();
                todayPage.verifyPayments([`Rent ${TODAY}₹1,000.00Mark paid`]);
                seed('transactions', {
                    ...{ date: TODAY, kind: 'expense', amount: 100_000, accountId, category: 'rent', note: 'Rent' },
                    recurringId: id,
                    due: TODAY,
                });
            });
        });

        todayPage.markPaid('Rent');

        todayPage.verifyError('due: is already paid');
        todayPage.verifyNoPayments();
    });

    /**
     * Test Description: Leaves the page open past midnight and verifies that returning shows the new day.
     */
    it('Shows the new day when a page left open is returned to', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'Tomorrow', due: '2026-01-16', priority: 'normal', done: false });
        todayPage.open();
        todayPage.verifyTotals('₹0.00', '₹0.00'); // the day has loaded before the date changes
        todayPage.verifyTasks([]);

        cy.clock().invoke('setSystemTime', NEXT_DAY);
        returnToWindow();

        todayPage.verifyTasks(['Tomorrow 2026-01-16']);
    });

    /**
     * Test Description: Leaves the page open across month-end and verifies that Spent this month resets.
     */
    it('Resets monthly spending when the page crosses into a new month', TEST_TAG_REGRESSION, () => {
        const endOfJanuary = new Date(2026, 0, 31, 12).getTime();
        const startOfFebruary = new Date(2026, 1, 1, 12).getTime();

        cy.clock().invoke('setSystemTime', endOfJanuary);
        seedAccount('Bank', 200_000).then(({ id: accountId }) => {
            seed('transactions', {
                date: '2026-01-31',
                kind: 'expense',
                amount: 125_000,
                accountId,
                category: 'food',
                note: 'Dinner',
            });
        });

        todayPage.open();
        todayPage.verifyTotals('₹1,250.00', '₹0.00');

        cy.clock().invoke('setSystemTime', startOfFebruary);
        returnToWindow();

        todayPage.verifyTotals('₹0.00', '₹0.00');
    });

    /**
     * Test Description: Fails the load of the page and verifies the message and that nothing else is shown.
     */
    it('Says why the day cannot be loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/today', 'Could not load today');

        todayPage.open();
        todayPage.verifyError('Could not load today');
        todayPage.verifyNoSections();
    });

    /**
     * Test Description: Fails the save of a tick and verifies the message and that the task stays.
     */
    it('Keeps a task when completing it fails', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'Call', due: TODAY, priority: 'normal', done: false });
        failRequest('PATCH', '/api/todos/*', 'Could not save the task');

        todayPage.open();
        todayPage.completeTask('Call');
        todayPage.verifyError('Could not save the task');
        todayPage.verifyTasks([`Call ${TODAY}`]);
    });

    /**
     * Test Description: Adds data in another window while the welcome card is open, then presses Load sample data
     * and verifies the real data is kept and the refusal is shown.
     */
    it('Refuses to wipe data added in another window when Load sample data is pressed', TEST_TAG_REGRESSION, () => {
        todayPage.open();
        todayPage.verifyWelcome(true);

        seed('todos', { title: 'Added elsewhere', due: TODAY, priority: 'high', done: false });
        todayPage.loadSample();

        todayPage.verifyError('This workspace already has data');
        todayPage.verifyWelcome(false);
        todayPage.verifyTasks([`Added elsewhere ${TODAY}`]);
    });
});
