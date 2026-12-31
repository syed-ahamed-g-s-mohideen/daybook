import appPage from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import recurringPage from '@support/pages/recurringPage/recurringPage';
import todayPage from '@support/pages/todayPage/todayPage';
import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { failRequest } from '@support/utils/network';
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

    /**
     * Test Description: Adds a monthly income with a last date, stops it, and stops an expense, which lowers the year's cost.
     */
    it('Lists, stops and deletes recurring income and expenses', TEST_TAG_SMOKE, () => {
        seedAccount('Bank').then(({ id: accountId }) => {
            const rent = { name: 'Rent', kind: 'expense', category: 'rent', amount: 100_000, every: 'monthly' };
            seed('recurring', { ...rent, start: '2026-01-05', accountId });
        });

        recurringPage.openList();
        recurringPage.verifyCost('₹12,000.00', '₹1,000.00');
        recurringPage.openModal('money');
        modalPage.fillBill({ kind: 'income', title: 'Stipend', amount: '2,500', end: '2026-01-31' });
        modalPage.verifyChoice('category', 'Salary');
        modalPage.submit();

        recurringPage.verifyListed('income', 'Stipend', {
            schedule: `Monthly from ${TODAY} until 2026-01-31`,
            amount: '₹2,500.00',
            canStop: true,
        });
        recurringPage.verifyCost('₹12,000.00', '₹1,000.00');

        recurringPage.stop('Stipend');
        recurringPage.verifyListed('income', 'Stipend', {
            schedule: `Monthly from ${TODAY} until ${TODAY}`,
            amount: '₹2,500.00',
            canStop: false,
        });
        recurringPage.stop('Rent');
        recurringPage.verifyCost('₹1,000.00', '₹83.33');

        recurringPage.pressOnList('Delete', 'Stipend');
        recurringPage.pressOnList('Delete', 'Rent');
        recurringPage.verifyNothingListed();
    });

    /**
     * Test Description: There is nothing to stop before the first date and after the last one.
     */
    it('Offers Stop only while a payment runs', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank').then(({ id: accountId }) => {
            const monthly = { kind: 'expense', category: 'health', amount: 50_000, every: 'monthly', accountId };
            seed('recurring', { ...monthly, name: 'Gym', start: '2026-02-01' });
            seed('recurring', { ...monthly, name: 'Old loan', start: '2025-01-05', end: '2025-12-05' });
        });

        recurringPage.openList();

        recurringPage.verifyListed('expense', 'Gym', {
            schedule: 'Monthly from 2026-02-01',
            amount: '₹500.00',
            canStop: false,
        });
        recurringPage.verifyListed('expense', 'Old loan', {
            schedule: 'Monthly from 2025-01-05 until 2025-12-05',
            amount: '₹500.00',
            canStop: false,
        });
    });

    /**
     * Test Description: Takes the last date off a payment and makes it income, which keeps a category that both types have.
     */
    it('Changes the type and the last date of a recurring payment', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank').then(({ id: accountId }) => {
            seed('recurring', {
                name: 'Refund',
                kind: 'expense',
                category: 'other',
                amount: 50_000,
                every: 'monthly',
                start: '2026-01-05',
                end: '2026-06-30',
                accountId,
            });
        });

        recurringPage.openList();
        recurringPage.pressOnList('Edit', 'Refund');
        modalPage.fillBill({ kind: 'income' });
        modalPage.verifyChoice('category', 'Other');
        modalPage.clearCalendarDate('end');
        modalPage.submit();

        recurringPage.verifyListed('income', 'Refund', {
            schedule: 'Monthly from 2026-01-05',
            amount: '₹500.00',
            canStop: true,
        });
    });

    /**
     * Test Description: A last date before the first is explained in the form, and nothing is saved.
     */
    it('Refuses a payment that ends before it starts', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank');

        recurringPage.openList();
        recurringPage.openModal('money');
        modalPage.fillBill({ title: 'Lease', amount: '900', due: '2026-01-20', end: '2026-01-10' });
        modalPage.submit();

        modalPage.verifyError('end: is before the start');
    });

    /**
     * Test Description: Fails the load of the payments and verifies that the page does not say that there are none.
     */
    it('Does not call the list empty when it cannot be loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/recurring', 'Could not load the payments');

        recurringPage.openList();
        appPage.verifyError('Could not load the payments');
        recurringPage.verifyNoList();
    });

    /**
     * Test Description: Pays a bill that another window has paid already. The page says so and shows it as paid.
     */
    it('Drops a payment that was already made elsewhere', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000).then(({ id: accountId }) => {
            const money = { kind: 'expense', amount: 10_000, accountId, category: 'rent' };
            seed('recurring', { ...money, name: 'Rent', every: 'yearly', start: TODAY }).then(({ id }) => {
                todayPage.open();
                todayPage.verifySection('bills', { count: 1, paidCount: 0 });
                seed('transactions', { ...money, date: TODAY, note: '', recurringId: id, due: TODAY });

                recurringPage.pay(id);
            });
        });

        appPage.verifyError('due: is already paid');
        todayPage.verifySection('bills', { count: 1, paidCount: 1 });
    });
});
