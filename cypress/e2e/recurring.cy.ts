import overviewPage from '@support/pages/overviewPage/overviewPage';
import recurringPage from '@support/pages/recurringPage/recurringPage';
import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { failRequest } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Recurring payments', () => {
    /**
     * Test Description: Adds an open-ended expense and an income with a last date and verifies how each is listed.
     */
    it('Adds payments with and without a last date', TEST_TAG_SMOKE, () => {
        seedAccount('Bank');

        recurringPage.open();
        recurringPage.verifyNoPayments();
        recurringPage.add({ name: 'Rent', account: 'Bank', amount: '15000', category: 'rent', start: '2026-01-05' });
        recurringPage.add({
            name: 'Bonus',
            kind: 'income',
            account: 'Bank',
            amount: '500.25',
            category: 'salary',
            every: 'yearly',
            end: '2028-01-15',
        });

        recurringPage.verifyPayment('Rent', 'monthly from 2026-01-05', '₹15,000.00');
        recurringPage.verifyStoppable('Rent', true);
        recurringPage.verifyPayment('Bonus', `yearly from ${TODAY} until 2028-01-15`, '₹500.25');
        recurringPage.verifyStoppable('Bonus', false);
    });

    /**
     * Test Description: Stops one payment and deletes another: the stopped one keeps its past due dates,
     * the deleted one disappears from every month.
     */
    it('Keeps history after Stop and removes it after Delete', TEST_TAG_SMOKE, () => {
        seedAccount('Bank').then(({ id: accountId }) => {
            const monthly = { kind: 'expense', amount: 50_000, accountId, category: 'health', every: 'monthly' };

            seed('recurring', { ...monthly, name: 'Gym', start: '2025-12-20' });
            seed('recurring', { ...monthly, name: 'Music', start: '2025-12-21' });
        });

        recurringPage.open();
        recurringPage.stop('Gym');
        recurringPage.verifyPayment('Gym', `monthly from 2025-12-20 until ${TODAY}`, '₹500.00');
        recurringPage.verifyStoppable('Gym', false);
        recurringPage.delete('Music');
        recurringPage.verifyNoPayment('Music');

        overviewPage.open();
        overviewPage.verifyQuietMonth();
        overviewPage.showMonth('2025-12');
        overviewPage.verifyDueList(['Gym 2025-12-20₹500.00Mark paid']);
    });

    const monthEnds = [
        { every: 'monthly', start: '2026-01-31', month: '2026-02', due: '2026-02-28' },
        { every: 'monthly', start: '2026-01-31', month: '2026-03', due: '2026-03-31' },
        { every: 'monthly', start: '2026-01-31', month: '2026-04', due: '2026-04-30' },
        { every: 'yearly', start: '2024-02-29', month: '2026-02', due: '2026-02-28' },
        { every: 'yearly', start: '2024-02-29', month: '2028-02', due: '2028-02-29' },
    ];

    monthEnds.forEach(({ every, start, month, due }) => {
        /**
         * Test Description: Verifies the due date of a payment that starts on a day some months lack.
         */
        it(`Puts a ${every} payment from ${start} on ${due}`, TEST_TAG_REGRESSION, () => {
            seedAccount('Bank').then(({ id: accountId }) => {
                seed('recurring', {
                    name: 'Bill',
                    kind: 'expense',
                    amount: 10_000,
                    accountId,
                    category: 'other',
                    every,
                    start,
                });
            });

            overviewPage.open();
            overviewPage.showMonth(month);
            overviewPage.verifyDueList([`Bill ${due}₹100.00Mark paid`]);
        });
    });

    const refusedCases = [
        {
            description: 'the amount has three decimals',
            values: { amount: '1.234' },
            error: 'Enter an amount such as 250 or 250.50',
        },
        {
            description: 'the amount is zero',
            values: { amount: '0' },
            error: 'amount: Too small: expected number to be >0',
        },
        {
            description: 'it ends before it starts',
            values: { amount: '10', end: '2026-01-01' },
            error: 'end: is before the start',
        },
    ];

    refusedCases.forEach(({ description, values, error }) => {
        /**
         * Test Description: Sends a wrong recurring payment and verifies the reason and that nothing was added.
         */
        it(`Refuses a payment when ${description}`, TEST_TAG_REGRESSION, () => {
            seedAccount('Bank');

            recurringPage.open();
            recurringPage.fillForm({ name: 'Gym', account: 'Bank', ...values });
            recurringPage.submit();
            recurringPage.verifyError(error);
            recurringPage.verifyNoPayments();
        });
    });

    /**
     * Test Description: Fails the load of the list and verifies the message.
     */
    it('Says why the recurring payments cannot be loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/recurring', 'Could not load the payments');

        recurringPage.open();
        recurringPage.verifyError('Could not load the payments');
    });
});
