import modalPage from '@support/pages/modalPage/modalPage';
import recurringPage from '@support/pages/recurringPage/recurringPage';
import todayPage from '@support/pages/todayPage/todayPage';
import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Recurring Bills', () => {
    /**
     * Test Description: Loads sample data and marks overdue and upcoming recurring bills paid, updating stamps and Today KPIs.
     */
    it('Marks recurring bills paid and updates Today KPIs', TEST_TAG_SMOKE, () => {
        todayPage.open();
        todayPage.loadSample();
        recurringPage.verifyBills({ text: '1 Overdue' });

        cy.request('/api/recurring').then(({ body }) => {
            const rent = body.find((r: { name: string }) => r.name === 'Rent');
            const music = body.find((r: { name: string }) => r.name === 'Music');
            recurringPage.pay(music.id);
            recurringPage.verifyBills({ text: '1 Overdue' });
            recurringPage.pay(rent.id);
        });
        recurringPage.verifyBills({ paidCount: 2 });
        recurringPage.verifyBills({ text: 'All Paid' });
        todayPage.verifyKpis({ spent: '₹18,949.00', received: '₹60,000.00' });
    });

    /**
     * Test Description: Covers overdue, paid-this-month, and future recurring bills along with editing and deleting.
     */
    it('Handles overdue, paid, and future bills with edit and delete', TEST_TAG_REGRESSION, () => {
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

        recurringPage.openToday();
        recurringPage.verifyBills({ text: 'Overdue' });
        recurringPage.verifyBills({ count: 3 });
        recurringPage.verifyBills({ paidCount: 1 });

        cy.request('/api/recurring').then(({ body }) => {
            const overdue = body.find((r: { name: string }) => r.name === 'Overdue Rent');
            const future = body.find((r: { name: string }) => r.name === 'Future Annual');
            recurringPage.edit(overdue.id);
            modalPage.verifyOpen('Edit Recurring Payment');
            modalPage.fillBill({ title: 'Rent Edited', amount: '1200' });
            modalPage.submit();
            recurringPage.verifyBills({ text: 'Rent Edited' });

            recurringPage.delete(future.id);
            recurringPage.verifyBills({ count: 2 });
        });
    });

    /**
     * Test Description: Lists a recurring payment whose last date has passed as ended, without a way to pay it.
     */
    it('Shows that a recurring payment has ended', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000).then(({ id: accountId }) => {
            seed('recurring', {
                name: 'Old gym',
                kind: 'expense',
                amount: 20_000,
                accountId,
                category: 'health',
                every: 'monthly',
                start: '2025-05-05',
                end: '2025-08-05',
            }).then(({ id }) => {
                recurringPage.openToday();
                recurringPage.verifyBills({ count: 1, text: 'Ended 2025-08-05' });
                recurringPage.verifyCanPay(id, false);
            });
        });
    });

    /**
     * Test Description: Adds a recurring payment with a first date picked from the calendar.
     */
    it('Adds a recurring payment with a chosen first date', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000);
        recurringPage.openToday();
        recurringPage.openModal('today');
        modalPage.fillBill({ title: 'Internet', amount: '799', due: '2026-01-20' });
        modalPage.submit();

        recurringPage.verifyBills({ count: 1, text: ['Internet', 'Due 2026-01-20'] });
    });

    /**
     * Test Description: Displays the account dropdown when multiple accounts exist and creates a bill with a custom category.
     */
    it('Shows account selector for multiple accounts and saves custom bill category', TEST_TAG_REGRESSION, () => {
        let firstId = '';
        seedAccount('Primary Bank', 100_000).then(({ id }) => {
            firstId = id;
            seed('accounts', { name: 'Savings', type: 'savings', opening: 50_000 });
        });

        cy.visit('/#/money');
        cy.then(() => {
            recurringPage.openModal('money');
            modalPage.verifyOpen('New Recurring Payment');
            modalPage.verifyBillAccountSelector(true);
            modalPage.fillBill({
                title: 'Hosting',
                amount: '299',
                accountId: firstId,
                category: '__custom__',
                customCategoryName: '   ',
            });
            modalPage.submit();
            modalPage.verifyError('Enter a custom category name.');

            modalPage.fillBill({ customCategoryName: 'Cloud' });
            modalPage.submit();
            modalPage.verifyClosed();
        });
    });
});
