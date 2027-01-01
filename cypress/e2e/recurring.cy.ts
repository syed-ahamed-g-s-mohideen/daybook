import appPage from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import recurringPage from '@support/pages/recurringPage/recurringPage';
import todayPage from '@support/pages/todayPage/todayPage';
import { keepBills, seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { failRequest } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';
import { SAMPLE, sampleTotals } from '../../tests/sample';

describe('Recurring Bills', () => {
    /**
     * Test Description: Marks bills paid and updates Today.
     */
    it('Marks recurring bills paid and updates Today KPIs', TEST_TAG_SMOKE, () => {
        appPage.visit('/');
        todayPage.configureToday({ sample: true });
        recurringPage.checkBills({ text: SAMPLE.overdue });

        recurringPage.configureBills({ pay: [SAMPLE.bill.music] });
        recurringPage.checkBills({ text: SAMPLE.overdue });
        recurringPage.configureBills({ pay: [SAMPLE.bill.rent] });
        todayPage.checkToday(sampleTotals({ paid: 'both' }));
        recurringPage.checkBills({ text: 'Upcoming' });

        // Paid bills close the list, so they come back into sight once no other bill is left.
        keepBills([SAMPLE.bill.rent, SAMPLE.bill.music]);
        cy.reload();
        recurringPage.checkBills({ count: 2, paidCount: 2 });
        recurringPage.checkBills({ text: 'All Paid' });
    });

    /**
     * Test Description: Overdue, paid and future bills, with edit and delete.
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

        appPage.visit('/');
        recurringPage.checkBills({ count: 3, paidCount: 1, text: 'Overdue' });
        recurringPage.checkBill('Overdue Rent', {
            amount: '₹1,000.00',
            due: '2026-01-05',
            every: 'monthly',
            isPaid: false,
        });
        recurringPage.checkBill('Future Annual', { amount: '₹500.00', due: '2026-06-15', every: 'yearly' });
        recurringPage.checkBill('Paid Utility', { amount: '₹200.00', isPaid: true });

        recurringPage.editBill('Overdue Rent', { title: 'Rent Edited', amount: '1200' });
        recurringPage.checkBills({ count: 3, text: 'Rent Edited' });
        recurringPage.checkBill('Rent Edited', { amount: '₹1,200.00', due: '2026-01-05', every: 'monthly' });
        recurringPage.openBill('Rent Edited');
        modalPage.checkBillForm({ amount: '1200.00', category: 'rent', every: 'monthly', due: '2026-01-05' });
        modalPage.dismiss();

        recurringPage.configureBills({ remove: ['Future Annual'] });
        recurringPage.checkBills({ count: 2 });
    });

    /**
     * Test Description: An ended payment cannot be paid.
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
            });
        });

        appPage.visit('/');
        recurringPage.checkBills({ count: 1, text: 'Ended 2025-08-05' });
        recurringPage.checkBill('Old gym', { canPay: false });
    });

    it('Adds a recurring payment with a chosen first date', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000);
        appPage.visit('/');
        recurringPage.addBill({ title: 'Internet', amount: '799', due: '2026-01-20' });

        recurringPage.checkBills({ count: 1, text: ['Internet', 'Due 2026-01-20'] });
    });

    /**
     * Test Description: The account choice shows with several accounts.
     */
    it('Shows account selector for multiple accounts and saves custom bill category', TEST_TAG_REGRESSION, () => {
        seedAccount('Primary Bank', 100_000);
        seed('accounts', { name: 'Savings', type: 'savings', opening: 50_000 });

        appPage.visit('/money/recurring');
        recurringPage.addBill({}, { from: 'money', submit: false });
        modalPage.checkDialog({ heading: 'New Recurring Payment' });
        modalPage.checkBillForm({ hasAccountPicker: true });
        modalPage.configureBill({
            title: 'Hosting',
            amount: '299',
            account: 'Primary Bank',
            newCategory: { name: '   ' },
        });
        modalPage.submit({ error: 'Enter a custom category name.' });

        modalPage.configureBill({ newCategory: { name: 'Cloud' } });
        modalPage.submit();
        recurringPage.checkListed('expense', 'Hosting', {
            schedule: `Monthly from ${TODAY}`,
            amount: '₹299.00',
            canStop: true,
        });
        recurringPage.openBill('Hosting');
        modalPage.checkBillForm({ account: 'Primary Bank', amount: '299.00' });
    });

    /**
     * Test Description: Stopping an expense lowers the yearly cost.
     */
    it('Lists, stops and deletes recurring income and expenses', TEST_TAG_SMOKE, () => {
        seedAccount('Bank').then(({ id: accountId }) => {
            const rent = { name: 'Rent', kind: 'expense', category: 'rent', amount: 100_000, every: 'monthly' };
            seed('recurring', { ...rent, start: '2026-01-05', accountId });
        });

        appPage.visit('/money/recurring');
        recurringPage.checkBills({ cost: { perYear: '₹12,000.00', perMonth: '₹1,000.00' } });
        recurringPage.addBill({}, { from: 'money', submit: false });
        modalPage.configureBill({ kind: 'income', title: 'Stipend', amount: '2,500', end: '2026-01-31' });
        modalPage.checkBillForm({ category: 'salary' });
        modalPage.submit();

        recurringPage.checkListed('income', 'Stipend', {
            schedule: `Monthly from ${TODAY} until 2026-01-31`,
            amount: '₹2,500.00',
            canStop: true,
        });
        recurringPage.checkBills({ cost: { perYear: '₹12,000.00', perMonth: '₹1,000.00' } });

        recurringPage.configureBills({ stop: ['Stipend'] });
        recurringPage.checkListed('income', 'Stipend', {
            schedule: `Monthly from ${TODAY} until ${TODAY}`,
            amount: '₹2,500.00',
            canStop: false,
        });
        recurringPage.configureBills({ stop: ['Rent'] });
        recurringPage.checkBills({ cost: { perYear: '₹1,000.00', perMonth: '₹83.33' } });

        recurringPage.configureBills({ remove: ['Stipend'] });
        recurringPage.configureBills({ remove: ['Rent'] });
        recurringPage.checkNothingListed();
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

        appPage.visit('/money/recurring');

        recurringPage.checkListed('expense', 'Gym', {
            schedule: 'Monthly from 2026-02-01',
            amount: '₹500.00',
            canStop: false,
        });
        recurringPage.checkListed('expense', 'Old loan', {
            schedule: 'Monthly from 2025-01-05 until 2025-12-05',
            amount: '₹500.00',
            canStop: false,
        });
    });

    /**
     * Test Description: A shared category survives the change of type.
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

        appPage.visit('/money/recurring');
        recurringPage.openBill('Refund');
        modalPage.configureBill({ kind: 'income' });
        modalPage.checkBillForm({ category: 'other', amount: '500.00', end: '2026-06-30' });
        modalPage.configureBill({ end: '' });
        modalPage.submit();

        recurringPage.checkListed('income', 'Refund', {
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

        appPage.visit('/money/recurring');
        recurringPage.addBill({}, { from: 'money', submit: false });
        modalPage.configureBill({ title: 'Lease', amount: '900', due: '2026-01-20', end: '2026-01-10' });
        modalPage.submit({ error: 'end: is before the start' });
        modalPage.dismiss({ by: 'cancel', discard: true });
        recurringPage.checkNothingListed();
    });

    /**
     * Test Description: A failed load is not shown as empty.
     */
    it('Does not call the list empty when it cannot be loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/recurring', 'Could not load the payments');

        appPage.visit('/money/recurring');
        appPage.checkPage({ error: 'Could not load the payments' });
        recurringPage.checkNoList();
    });

    /**
     * Test Description: A bill paid elsewhere shows as paid.
     */
    it('Drops a payment that was already made elsewhere', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000).then(({ id: accountId }) => {
            const money = { kind: 'expense', amount: 10_000, accountId, category: 'rent' };
            seed('recurring', { ...money, name: 'Rent', every: 'yearly', start: TODAY }).then(({ id }) => {
                appPage.visit('/');
                todayPage.checkSection('bills', { count: 1, paidCount: 0 });
                seed('transactions', { ...money, date: TODAY, note: '', recurringId: id, due: TODAY });

                recurringPage.configureBills({ pay: ['Rent'] });
            });
        });

        appPage.checkPage({ error: 'due: is already paid' });
        todayPage.checkSection('bills', { count: 1, paidCount: 1 });
    });
});
