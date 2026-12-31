import appPage from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import todayPage from '@support/pages/todayPage/todayPage';
import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Chapter 01: Today', () => {
    /**
     * Test Description: Shows fresh empty states, loads sample data, and updates KPIs and cards on Today.
     */
    it('Shows empty states and loads sample data with updated KPIs', TEST_TAG_SMOKE, () => {
        todayPage.open();
        todayPage.verifyEmptyBanner(true);
        todayPage.verifyKpis({ spent: '₹0.00', received: '₹0.00' });
        todayPage.verifyKpis({ spentNote: 'No expenses yet' });
        todayPage.verifyKpis({ receivedNote: '0 income entries' });
        todayPage.verifySection('bills', { text: 'No recurring bills' });
        todayPage.verifySection('tasks', { text: 'No open tasks' });
        todayPage.verifySection('schedule', { text: 'No events scheduled.' });

        todayPage.loadSample();
        todayPage.verifyEmptyBanner(false);
        todayPage.verifyKpis({ spent: '₹2,750.00', received: '₹60,000.00' });
        todayPage.verifyKpis({ receivedNote: '1 income entry' });
        todayPage.verifySection('bills', { text: '1 Overdue' });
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

        todayPage.open();
        todayPage.verifySection('bills', { text: 'Overdue' });
        todayPage.verifySection('bills', { count: 3 });
        todayPage.verifySection('bills', { paidCount: 1 });
    });

    /**
     * Test Description: Adds events, transactions, and bills directly from Today modals, handles event edit/delete, and renders tablet layout cleanly.
     */
    it('Supports quick-add modals on Today and renders tablet spread cleanly', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000);
        seed('events', { title: 'Stand-up', start: TODAY, time: '09:30', repeat: 'daily' });
        seed('events', { title: 'Holiday', start: TODAY, repeat: 'none' });

        todayPage.open();
        todayPage.verifySection('schedule', { text: 'Stand-up' });
        todayPage.verifySection('schedule', { text: 'Daily' });
        todayPage.verifySection('schedule', { text: 'All Day' });

        todayPage.openModal('event');
        modalPage.fillEvent({ title: 'Midnight Deploy', repeat: 'none' });
        modalPage.pickTime('evTime', 'AM', 12, 5);
        modalPage.verifyEventTimeLabel('12:05 AM');
        modalPage.submit();
        todayPage.verifySection('schedule', { text: 'Midnight Deploy' });

        todayPage.openModal('tx');
        modalPage.fillTransaction({ amount: '150', category: 'food', note: 'Lunch' });
        modalPage.submit();
        todayPage.verifyKpis({ spent: '₹150.00', received: '₹0.00' });

        todayPage.openModal('bill');
        modalPage.fillBill({ title: 'Fiber Net', amount: '999', every: 'monthly', category: 'utilities' });
        modalPage.submit();
        todayPage.verifySection('bills', { text: 'Fiber Net' });

        cy.request('/api/events').then(({ body }) => {
            const ev = body.find((e: { title: string }) => e.title === 'Midnight Deploy');
            todayPage.editEvent(ev.id);
            modalPage.fillEvent({ title: 'Deploy Done' });
            modalPage.clearTime('evTime');
            modalPage.submit();
            todayPage.verifySection('schedule', { text: 'Deploy Done' });
            todayPage.deleteEvent(ev.id);
        });

        cy.viewport(768, 1024);
        appPage.verifyMode('tablet');
        todayPage.verifySection('bills', { text: 'Fiber Net' });
    });
});
