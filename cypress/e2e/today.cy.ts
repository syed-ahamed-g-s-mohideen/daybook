import appPage from '@support/pages/appPage/appPage';
import todayPage from '@support/pages/todayPage/todayPage';
import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';
import recurringPage from '@support/pages/recurringPage/recurringPage';
import schedulePage from '@support/pages/schedulePage/schedulePage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';

describe('Chapter 01: Today', () => {
    /**
     * Test Description: Shows fresh empty states, loads sample data, and updates KPIs and cards on Today.
     */
    it('Shows empty states and loads sample data with updated KPIs', TEST_TAG_SMOKE, () => {
        appPage.visit('/');
        todayPage.checkToday({ isEmpty: true });
        todayPage.checkToday({
            spent: '₹0.00',
            received: '₹0.00',
            spentNote: 'No expenses yet',
            receivedNote: '0 income entries',
        });
        todayPage.checkSection('bills', { count: 0, text: 'No recurring bills' });
        todayPage.checkSection('tasks', { count: 0, text: 'No open tasks' });
        todayPage.checkSection('schedule', { count: 0, text: 'No events scheduled.' });

        todayPage.configureToday({ sample: true });
        todayPage.checkToday({ isEmpty: false });
        todayPage.checkToday({ spent: '₹2,750.00', received: '₹60,000.00', receivedNote: '1 income entry' });
        todayPage.checkSection('bills', { text: '1 Overdue' });
    });

    /**
     * Test Description: Covers overdue bills, paid-this-month fallback, and future-start recurring bill overview on Today.
     */
    it('Displays overdue, paid, and out-of-window recurring bills overview', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000).then(({ id: accountId }) => {
            seed('recurring', {
                name: 'Overdue Rent',
                kind: 'expense',
                amount: 100_000,
                accountId,
                category: 'rent',
                every: 'monthly',
                start: '2026-01-05',
            });
            seed('recurring', {
                name: 'Future Annual',
                kind: 'expense',
                amount: 50_000,
                accountId,
                category: 'other',
                every: 'yearly',
                start: '2026-06-15',
            });
            seed('recurring', {
                name: 'Paid Utility',
                kind: 'expense',
                amount: 20_000,
                accountId,
                category: 'utilities',
                every: 'yearly',
                start: '2026-01-02',
            }).then(({ id }) => {
                seed('transactions', {
                    date: TODAY,
                    kind: 'expense',
                    amount: 20_000,
                    accountId,
                    category: 'utilities',
                    note: 'Paid Utility',
                    recurringId: id,
                    due: '2026-01-02',
                });
            });
        });

        appPage.visit('/');
        todayPage.checkSection('bills', { count: 3, paidCount: 1, text: 'Overdue' });
    });

    /**
     * Test Description: Adds events, transactions, and bills directly from Today modals, handles event edit/delete, and renders tablet layout cleanly.
     */
    it('Supports quick-add modals on Today and renders tablet spread cleanly', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000);
        seed('events', { title: 'Stand-up', start: TODAY, time: '09:30', repeat: 'daily' });
        seed('events', { title: 'Holiday', start: TODAY, repeat: 'none' });

        appPage.visit('/');
        todayPage.checkSection('schedule', { count: 2 });
        todayPage.checkEvent({ title: 'Stand-up', time: '09:30', repeat: 'daily' });
        todayPage.checkEvent({ title: 'Holiday', time: '', repeat: 'none' });

        schedulePage.addEvent({ title: 'Midnight Deploy', time: '00:05', repeat: 'none' }, { from: 'today' });
        todayPage.checkEvent({ title: 'Midnight Deploy', time: '00:05', repeat: 'none' });

        transactionsPage.addTransaction({ amount: '150', category: 'food', note: 'Lunch' }, { from: 'today' });
        todayPage.checkToday({ spent: '₹150.00', received: '₹0.00' });

        recurringPage.addBill({ title: 'Fiber Net', amount: '999', every: 'monthly', category: 'utilities' });
        todayPage.checkSection('bills', { count: 1, text: 'Fiber Net' });

        todayPage.editEvent('Midnight Deploy', { title: 'Deploy Done', time: '' });
        todayPage.checkEvent({ title: 'Deploy Done', time: '', repeat: 'none' });
        todayPage.deleteEvent('Deploy Done');
        todayPage.checkSection('schedule', { count: 2 });

        cy.viewport(768, 1024);
        appPage.checkBook({ mode: 'tablet' });
        todayPage.checkSection('bills', { text: 'Fiber Net' });
    });
});
