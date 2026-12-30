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

        recurringPage.verifyPayment('Rent', 'Monthly from 2026-01-05', '₹15,000.00');
        recurringPage.verifyStoppable('Rent', true);
        recurringPage.verifyPayment('Bonus', `Yearly from ${TODAY} until 2028-01-15`, '₹500.25');
        recurringPage.verifyStoppable('Bonus', true);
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
        recurringPage.verifyPayment('Gym', `Monthly from 2025-12-20 until ${TODAY}`, '₹500.00');
        recurringPage.verifyStoppable('Gym', false);
        recurringPage.delete('Music');
        recurringPage.verifyNoPayment('Music');

        overviewPage.open();
        overviewPage.verifyQuietMonth();
        overviewPage.showMonth('2025-12');
        overviewPage.verifyDueList(['Gym 2025-12-20₹500.00Mark paid']);
    });

    /**
     * Test Description: Stops a payment that has a later last date, and verifies that one already ended
     * cannot be stopped.
     */
    it('Stops a payment early even when it has a last date', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank').then(({ id: accountId }) => {
            const monthly = { kind: 'expense', amount: 50_000, accountId, category: 'health', every: 'monthly' };

            seed('recurring', { ...monthly, name: 'Gym', start: '2025-12-20', end: '2027-12-20' });
            seed('recurring', { ...monthly, name: 'Old loan', start: '2025-01-05', end: '2025-12-05' });
        });

        recurringPage.open();
        recurringPage.verifyStoppable('Old loan', false);
        recurringPage.stop('Gym');

        recurringPage.verifyPayment('Gym', `Monthly from 2025-12-20 until ${TODAY}`, '₹500.00');
        recurringPage.verifyStoppable('Gym', false);
    });

    /**
     * Test Description: Opens the form before any account exists.
     */
    it('Asks for an account before a payment can be added', TEST_TAG_REGRESSION, () => {
        recurringPage.open();
        recurringPage.verifyAccountChoices(['Add an account first']);
    });

    /**
     * Test Description: Fails the load of the accounts and verifies the message.
     */
    it('Says why the accounts to pay from cannot be loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/accounts', 'Could not load the accounts');

        recurringPage.open();
        recurringPage.verifyError('Could not load the accounts');
        recurringPage.verifyAccountChoices([]);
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
     * Test Description: Edits a recurring payment, cancels once, updates values and clears its last date.
     */
    it('Edits a recurring payment and clears its end date', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank').then(({ id: accountId }) => {
            seed('recurring', {
                name: 'Gym',
                kind: 'expense',
                amount: 50_000,
                accountId,
                category: 'health',
                every: 'monthly',
                start: '2026-01-05',
                end: '2026-06-30',
            });
        });

        recurringPage.open();
        recurringPage.edit('Gym');
        recurringPage.cancel();
        recurringPage.verifyPayment('Gym', 'Monthly from 2026-01-05 until 2026-06-30', '₹500.00');

        recurringPage.edit('Gym');
        recurringPage.setName('Fitness');
        recurringPage.setAmount('750');
        recurringPage.clearEnd();
        recurringPage.submit();
        recurringPage.verifyPayment('Fitness', 'Monthly from 2026-01-05', '₹750.00');
    });

    /**
     * Test Description: Adds a recurring payment with a custom category and confirms it stays selectable.
     */
    it('Supports custom categories for recurring payments', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank');

        recurringPage.open();
        cy.get('[data-test=recurring-form] input[name=name]').type('Pet Club');
        cy.get('[data-test=recurring-form] input[name=amount]').type('400');
        cy.get('[data-test=recurring-form] select[name=accountId]').select('Bank');
        cy.get('[data-test=recurring-form] select[name=category]').select('__custom__');
        cy.get('[data-test=custom-category]').type('Subscriptions');
        recurringPage.submit();

        recurringPage.verifyPayment('Pet Club', `Monthly from ${TODAY}`, '₹400.00');
        cy.get('[data-test=recurring-form] select[name=category] option[value="Subscriptions"]').should('exist');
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
