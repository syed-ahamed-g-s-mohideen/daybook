import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { failRequest } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Dashboard', () => {
    /**
     * Test Description: Shows empty messages when there are no accounts or spending yet.
     */
    it('Shows empty states before any accounts or transactions exist', TEST_TAG_REGRESSION, () => {
        cy.visit('/#/dashboard');
        cy.get('[data-test=title]').should('have.text', 'Dashboard');
        cy.get('[data-test=account-filters]').should('not.exist');
        cy.get('[data-test=net-worth]').should('contain.text', '₹0.00');
        cy.get('[data-test=dashboard-accounts] [data-test=empty]').should('have.text', 'No accounts yet.');
        cy.get('[data-test=dashboard-categories] [data-test=empty]').should('have.text', 'No spending recorded yet.');
    });

    /**
     * Test Description: Summarizes net worth, cash flow, accounts and spending across accounts, and filters by account.
     */
    it('Shows multi-account overview and filters by individual account', TEST_TAG_SMOKE, () => {
        seedAccount('Bank', 100_000).then(({ id: bank }) => {
            seed('accounts', { name: 'Cash', type: 'cash', opening: 10_000 }).then(({ id: cash }) => {
                seed('transactions', {
                    date: TODAY,
                    kind: 'income',
                    amount: 500_000,
                    accountId: bank,
                    category: 'salary',
                    note: 'Salary',
                });
                seed('transactions', {
                    date: TODAY,
                    kind: 'expense',
                    amount: 120_000,
                    accountId: bank,
                    category: 'rent',
                    note: 'Rent',
                });
                seed('transactions', {
                    date: TODAY,
                    kind: 'expense',
                    amount: 30_000,
                    accountId: cash,
                    category: 'food',
                    note: 'Lunch',
                });
                seed('transactions', {
                    date: TODAY,
                    kind: 'transfer',
                    amount: 50_000,
                    accountId: bank,
                    toAccountId: cash,
                    category: 'other',
                    note: 'ATM',
                });
            });
        });

        cy.visit('/#/dashboard');
        cy.get('[data-test=net-worth]').should('contain.text', '₹4,600.00');
        cy.get('[data-test=total-income]').should('contain.text', '₹5,000.00');
        cy.get('[data-test=total-expense]').should('contain.text', '₹1,500.00');
        cy.get('[data-test=net-flow]').should('contain.text', '₹3,500.00');
        cy.get('[data-test=dashboard-account]').should('have.length', 2);
        cy.get('[data-test=dashboard-categories] li')
            .eq(0)
            .should('contain.text', 'Rent')
            .and('contain.text', '₹1,200.00');
        cy.get('[data-test=dashboard-categories] li')
            .eq(1)
            .should('contain.text', 'Food')
            .and('contain.text', '₹300.00');

        cy.contains('[data-test=account-filters] button', 'Cash').click();
        cy.get('[data-test=net-worth]').should('contain.text', '₹300.00');
        cy.get('[data-test=total-income]').should('contain.text', '₹0.00');
        cy.get('[data-test=total-expense]').should('contain.text', '₹300.00');
        cy.get('[data-test=net-flow]').should('contain.text', '-₹300.00');
        cy.get('[data-test=dashboard-account]').should('have.length', 1).and('contain.text', 'Cash');
        cy.get('[data-test=dashboard-categories] li').should('have.length', 1).and('contain.text', 'Food');

        cy.contains('[data-test=account-filters] button', 'All accounts').click();
        cy.get('[data-test=dashboard-account]').should('have.length', 2);
    });

    /**
     * Test Description: Filters dashboard spending by date range presets and custom from/to dates.
     */
    it('Filters spending by date range presets and custom range', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000).then(({ id: bank }) => {
            seed('transactions', {
                date: TODAY,
                kind: 'expense',
                amount: 40_000,
                accountId: bank,
                category: 'groceries',
                note: 'January Shop',
            });
            seed('transactions', {
                date: '2025-11-10',
                kind: 'expense',
                amount: 90_000,
                accountId: bank,
                category: 'rent',
                note: 'November Rent',
            });
            seed('transactions', {
                date: '2025-05-01',
                kind: 'expense',
                amount: 20_000,
                accountId: bank,
                category: 'food',
                note: '',
            });
        });

        cy.visit('/#/dashboard');
        cy.get('[data-test=total-expense]').should('contain.text', '₹1,500.00');
        cy.get('[data-test=dashboard-trend] li').should('have.length', 3);
        cy.get('[data-test=dashboard-top-expenses] li').should('have.length', 3);

        cy.get('[data-test=range-month]').click();
        cy.get('[data-test=total-expense]').should('contain.text', '₹400.00');

        cy.get('[data-test=range-3m]').click();
        cy.get('[data-test=total-expense]').should('contain.text', '₹1,300.00');

        cy.get('[data-test=range-year]').click();
        cy.get('[data-test=total-expense]').should('contain.text', '₹400.00');

        cy.get('[data-test=range-custom]').click();
        cy.get('[data-test=range-from]').clear();
        cy.get('[data-test=range-from]').type('2025-11-01');
        cy.get('[data-test=range-to]').clear();
        cy.get('[data-test=range-to]').type('2025-11-30');
        cy.get('[data-test=total-expense]').should('contain.text', '₹900.00');
        cy.get('[data-test=dashboard-top-expenses]').should('contain.text', 'November Rent');

        cy.get('[data-test=range-from]').clear();
        cy.get('[data-test=range-to]').clear();
        cy.get('[data-test=total-expense]').should('contain.text', '₹1,500.00');

        cy.get('[data-test=range-all]').click();
        cy.get('[data-test=total-expense]').should('contain.text', '₹1,500.00');
    });

    /**
     * Test Description: Reports failures when accounts cannot be loaded.
     */
    it('Reports account load errors on the dashboard', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/accounts', 'Could not load accounts');
        cy.visit('/#/dashboard');
        cy.get('[data-test=error]').should('have.text', 'Could not load accounts');
    });

    /**
     * Test Description: Reports failures when transactions cannot be loaded.
     */
    it('Reports transaction load errors on the dashboard', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/transactions', 'Could not load transactions');
        cy.visit('/#/dashboard');
        cy.get('[data-test=error]').should('have.text', 'Could not load transactions');
    });
});
