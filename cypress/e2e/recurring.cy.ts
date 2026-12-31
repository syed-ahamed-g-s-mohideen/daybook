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
        recurringPage.verifyCardText('1 Overdue');

        cy.request('/api/recurring').then(({ body }) => {
            const rent = body.find((r: { name: string }) => r.name === 'Rent');
            const music = body.find((r: { name: string }) => r.name === 'Music');
            recurringPage.pay(music.id);
            recurringPage.verifyCardText('1 Overdue');
            recurringPage.pay(rent.id);
        });
        recurringPage.verifyPaidStampCount(1);
        recurringPage.verifyCardText('1 Upcoming');
        todayPage.verifyKpis('₹18,949.00', '₹60,000.00');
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
        recurringPage.verifyCardText('Overdue');
        recurringPage.verifyCount(3);
        recurringPage.verifyPaidStampCount(1);

        cy.request('/api/recurring').then(({ body }) => {
            const overdue = body.find((r: { name: string }) => r.name === 'Overdue Rent');
            const future = body.find((r: { name: string }) => r.name === 'Future Annual');
            recurringPage.edit(overdue.id);
            modalPage.verifyOpen('Edit Recurring Payment');
            recurringPage.fillForm({ title: 'Rent Edited', amount: '1200' });
            recurringPage.submit();
            recurringPage.verifyCardText('Rent Edited');

            recurringPage.delete(future.id);
            recurringPage.verifyCount(2);
        });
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
            recurringPage.openModalFromMoney();
            modalPage.verifyOpen('New Recurring Payment');
            recurringPage.verifyAccountSelector(true);
            recurringPage.fillForm({
                title: 'Hosting',
                amount: '299',
                accountId: firstId,
                category: '__custom__',
                customCategoryName: '   ',
            });
            recurringPage.submit();
            modalPage.verifyError('Enter a custom category name.');

            recurringPage.fillForm({ customCategoryName: 'Cloud' });
            recurringPage.submit();
            modalPage.verifyClosed();
        });
    });
});
