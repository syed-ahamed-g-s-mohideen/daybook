import accountsPage from '@support/pages/accountsPage/accountsPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';
import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { failRequest, holdRequest } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Transactions', () => {
    const MONTH = TODAY.slice(0, 7);

    /**
     * Test Description: Records a purchase, verifies the balance, then deletes it and verifies the balance again.
     */
    it('Takes a purchase from the account and gives it back when deleted', TEST_TAG_SMOKE, () => {
        seedAccount('Wallet', 100_000);

        transactionsPage.open();
        transactionsPage.verifyNoTransactions();
        transactionsPage.verifyToAccount(false);
        transactionsPage.add({ account: 'Wallet', amount: '250.50' });
        transactionsPage.verifyRows([{ name: 'Food', detail: `${TODAY} - Wallet`, amount: '-₹250.50' }]);
        accountsPage.open();
        accountsPage.verifyAccount('Wallet', 'Bank', '₹749.50');

        transactionsPage.open();
        transactionsPage.delete('Food');
        transactionsPage.verifyNoTransactions();
        accountsPage.open();
        accountsPage.verifyAccount('Wallet', 'Bank', '₹1,000.00');
    });

    /**
     * Test Description: Lists another month and returns to this one by emptying the month.
     */
    it('Lists the transactions of one month', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank').then(({ id: accountId }) => {
            const purchase = { kind: 'expense', amount: 1_000, accountId, category: 'food' };

            seed('transactions', { ...purchase, date: '2025-12-31', note: 'Cake' });
            seed('transactions', { ...purchase, date: '2026-01-01', note: 'Lunch' });
        });

        transactionsPage.open();
        transactionsPage.verifyRows([{ name: 'Lunch', detail: '2026-01-01 - Bank', amount: '-₹10.00' }]);
        transactionsPage.showMonth('2025-12');
        transactionsPage.verifyRows([{ name: 'Cake', detail: '2025-12-31 - Bank', amount: '-₹10.00' }]);
        transactionsPage.clearMonth();
        transactionsPage.verifyMonth(MONTH);
        transactionsPage.verifyRows([{ name: 'Lunch', detail: '2026-01-01 - Bank', amount: '-₹10.00' }]);
    });

    /**
     * Test Description: Holds the accounts back and verifies that no account is named "undefined".
     */
    it('Names the accounts only once they are known', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank').then(({ id: accountId }) => {
            seedAccount('Cash').then(({ id: toAccountId }) => {
                const move = { date: TODAY, kind: 'transfer', amount: 1_000, category: 'other', note: '' };

                seed('transactions', { ...move, accountId, toAccountId });
            });
        });
        const release = holdRequest('GET', '/api/accounts');

        transactionsPage.open();
        transactionsPage.verifyNoMissingName();
        release();

        transactionsPage.verifyRows([{ name: 'Other', detail: `${TODAY} - Bank to Cash`, amount: '₹10.00' }]);
    });

    /**
     * Test Description: Opens the form before any account exists.
     */
    it('Asks for an account before a transaction can be added', TEST_TAG_REGRESSION, () => {
        transactionsPage.open();
        transactionsPage.verifyAccountChoices(['Add an account first']);
    });

    /**
     * Test Description: Fails the load of the accounts and verifies the message.
     */
    it('Says why the accounts to choose from cannot be loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/accounts', 'Could not load the accounts');

        transactionsPage.open();
        transactionsPage.verifyError('Could not load the accounts');
    });

    const refusedCases = [
        {
            description: 'the amount is a word',
            values: { amount: 'ten' },
            error: 'Enter an amount such as 250 or 250.50',
        },
        {
            description: 'the amount has three decimals',
            values: { amount: '1.234' },
            error: 'Enter an amount such as 250 or 250.50',
        },
        {
            description: 'the amount is negative',
            values: { amount: '-5' },
            error: 'amount: Too small: expected number to be >0',
        },
        {
            description: 'a transfer stays in the same account',
            values: { amount: '10', kind: 'transfer' as const, toAccount: 'Bank' },
            error: 'toAccountId: choose a different account',
        },
    ];

    refusedCases.forEach(({ description, values, error }) => {
        /**
         * Test Description: Sends a wrong transaction and verifies the reason and that nothing was recorded.
         */
        it(`Refuses a transaction when ${description}`, TEST_TAG_REGRESSION, () => {
            seedAccount('Bank');

            transactionsPage.open();
            transactionsPage.fillForm({ account: 'Bank', ...values });
            transactionsPage.submit();
            transactionsPage.verifyError(error);
            transactionsPage.verifyAmountKept(values.amount);
            transactionsPage.verifyNoTransactions();
            cy.request('/api/transactions').its('body').should('have.length', 0);
        });
    });

    /**
     * Test Description: Edits a transfer, cancels, changes it to an expense, and keeps the editor open when saving fails.
     */
    it('Edits a transaction and cancels without saving', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000).then(({ id: bank }) => {
            seedAccount('Cash', 0).then(({ id: cash }) => {
                seed('transactions', {
                    date: TODAY,
                    kind: 'transfer',
                    amount: 25_000,
                    accountId: bank,
                    toAccountId: cash,
                    category: 'other',
                    note: 'Move cash',
                });
            });
        });

        transactionsPage.open();
        transactionsPage.edit('Move cash');
        transactionsPage.verifyToAccount(true);
        transactionsPage.cancel();
        transactionsPage.verifyToAccount(false);

        transactionsPage.edit('Move cash');
        transactionsPage.setAmount('300');
        transactionsPage.setNote('Groceries');
        transactionsPage.submit();
        transactionsPage.verifyRows([{ name: 'Groceries', detail: `${TODAY} - Bank to Cash`, amount: '₹300.00' }]);

        transactionsPage.edit('Groceries');
        transactionsPage.chooseKind('expense');
        failRequest('PATCH', '/api/transactions/*', 'Could not save');
        transactionsPage.submit();
        transactionsPage.verifyError('Could not save');

        transactionsPage.cancel();
        transactionsPage.verifyRows([{ name: 'Groceries', detail: `${TODAY} - Bank to Cash`, amount: '₹300.00' }]);
    });

    /**
     * Test Description: Converts a transfer to an expense when edited and removes the second account.
     */
    it('Changes a transfer into an expense when edited', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000).then(({ id: bank }) => {
            seedAccount('Cash', 0).then(({ id: cash }) => {
                seed('transactions', {
                    date: TODAY,
                    kind: 'transfer',
                    amount: 20_000,
                    accountId: bank,
                    toAccountId: cash,
                    category: 'other',
                    note: 'Swap',
                });
            });
        });

        transactionsPage.open();
        transactionsPage.edit('Swap');
        transactionsPage.chooseKind('expense');
        transactionsPage.submit();
        transactionsPage.verifyRows([{ name: 'Swap', detail: `${TODAY} - Bank`, amount: '-₹200.00' }]);
    });

    /**
     * Test Description: Verifies From Account / To Account transfer labels and saves transactions with a custom category.
     */
    it('Supports custom categories and From Account / To Account transfer labels', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000);
        seedAccount('Cash', 0);

        transactionsPage.open();
        transactionsPage.chooseKind('transfer');
        cy.get('[data-test=transaction-form]').should('contain.text', 'From Account').and('contain.text', 'To Account');

        transactionsPage.chooseKind('expense');
        cy.get('[data-test=transaction-form] input[name=amount]').type('350');
        cy.get('[data-test=transaction-form] select[name=accountId]').select('Bank');
        cy.get('[data-test=transaction-form] select[name=category]').select('__custom__');
        cy.get('[data-test=custom-category]').type('Pets');
        cy.get('[data-test=transaction-form] input[name=note]').type('Vet visit');
        transactionsPage.submit();

        transactionsPage.verifyRows([{ name: 'Vet visit', detail: `${TODAY} - Bank`, amount: '-₹350.00' }]);
        cy.get('[data-test=custom-category]').should('not.exist');
        cy.get('[data-test=transaction-form] select[name=category] option[value="Pets"]').should('exist');

        cy.visit('/#/dashboard');
        cy.get('[data-test=dashboard-categories]').should('contain.text', 'Pets').and('contain.text', '₹350.00');
    });

    /**
     * Test Description: Filters a month's transactions by type and category dropdowns and resets filters.
     */
    it('Filters transactions by type and category dropdowns and shows monthly snapshot', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000).then(({ id: bank }) => {
            seed('transactions', {
                date: TODAY,
                kind: 'income',
                amount: 600_000,
                accountId: bank,
                category: 'salary',
                note: 'Monthly Salary',
            });
            seed('transactions', {
                date: TODAY,
                kind: 'expense',
                amount: 50_000,
                accountId: bank,
                category: 'groceries',
                note: 'Supermarket',
            });
            seed('transactions', {
                date: TODAY,
                kind: 'expense',
                amount: 15_000,
                accountId: bank,
                category: 'food',
                note: 'Cafe Lunch',
            });
        });

        transactionsPage.open();
        cy.get('[data-test=month-snapshot]')
            .should('contain.text', '+₹6,000.00')
            .and('contain.text', '-₹650.00')
            .and('contain.text', '₹5,350.00');

        cy.get('[data-test=filter-kind]').select('expense');
        cy.get('[data-test=transaction]').should('have.length', 2);
        cy.get('[data-test=filter-category]').select('groceries');
        transactionsPage.verifyRows([{ name: 'Supermarket', detail: `${TODAY} - Bank`, amount: '-₹500.00' }]);

        cy.get('[data-test=filter-reset]').click();
        cy.get('[data-test=transaction]').should('have.length', 3);
    });

    /**
     * Test Description: Fails the load of the list and verifies the message.
     */
    it('Says why the transactions cannot be loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/transactions', 'Could not load the transactions');

        transactionsPage.open();
        transactionsPage.verifyError('Could not load the transactions');
    });
});
