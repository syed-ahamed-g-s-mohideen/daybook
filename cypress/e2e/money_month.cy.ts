import appPage from '@support/pages/appPage/appPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';
import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Money: Months, Filters & Pagination', () => {
    /**
     * Test Description: Switches between previous, next, current, and all months on the Money ledger.
     */
    it('Switches between previous, next, current, and all months', TEST_TAG_SMOKE, () => {
        seedAccount('Bank', 100_000).then(({ id: bankId }) => {
            seed('transactions', {
                date: '2025-12-20',
                kind: 'expense',
                amount: 90_000,
                accountId: bankId,
                category: 'shopping',
                note: 'Winter Coat',
            });
            seed('transactions', {
                date: TODAY,
                kind: 'expense',
                amount: 15_000,
                accountId: bankId,
                category: 'food',
                note: 'January Lunch',
            });
        });

        appPage.visit('/money');
        transactionsPage.checkLedger({ month: 'January 2026', text: 'January Lunch' });

        transactionsPage.configureLedger({ month: 'prev' });
        transactionsPage.checkLedger({ month: 'December 2025', count: 1, summary: '-₹900.00' });
        transactionsPage.checkTransaction('Winter Coat', { amount: '-₹900.00', date: '2025-12-20', account: 'Bank' });

        transactionsPage.configureLedger({ month: 'all' });
        transactionsPage.checkLedger({ month: 'All Months', count: 2, text: ['January Lunch', 'Winter Coat'] });

        transactionsPage.configureLedger({ month: 'next' });
        transactionsPage.checkLedger({ month: 'February 2026' });
        transactionsPage.configureLedger({ month: 'current' });
        transactionsPage.checkLedger({ month: 'January 2026' });
    });

    /**
     * Test Description: Filters ledger rows by type and category, closes filter menu on outside click, and resets filters.
     */
    it('Filters ledger by type and category and resets filters', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000).then(({ id: bankId }) => {
            seed('transactions', {
                date: TODAY,
                kind: 'income',
                amount: 500_000,
                accountId: bankId,
                category: 'salary',
                note: 'Monthly Salary',
            });
            seed('transactions', {
                date: TODAY,
                kind: 'expense',
                amount: 35_050,
                accountId: bankId,
                category: 'groceries',
                note: 'Supermarket',
            });
            seed('transactions', {
                date: TODAY,
                kind: 'expense',
                amount: 12_500,
                accountId: bankId,
                category: 'food',
                note: 'Cafe',
            });
        });

        appPage.visit('/money');
        transactionsPage.checkLedger({ count: 3 });

        transactionsPage.configureLedger({ menu: 'type' });
        transactionsPage.checkLedger({ typeMenuOpen: true });
        transactionsPage.configureLedger({ clickOutside: true });
        transactionsPage.checkLedger({ typeMenuOpen: false, resetVisible: false });

        transactionsPage.configureLedger({ menu: 'type' });
        transactionsPage.configureLedger({ menu: 'type' });
        transactionsPage.checkLedger({ typeMenuOpen: false });
        transactionsPage.configureLedger({ menu: 'category' });
        transactionsPage.checkLedger({ categoryMenuOpen: true });
        transactionsPage.configureLedger({ menu: 'category' });
        transactionsPage.checkLedger({ categoryMenuOpen: false });

        transactionsPage.configureLedger({ type: 'expense' });
        transactionsPage.checkLedger({ resetVisible: true, count: 2 });

        transactionsPage.configureLedger({ category: 'groceries' });
        transactionsPage.checkLedger({ count: 1, text: 'Supermarket' });
        transactionsPage.checkTransaction('Supermarket', {
            amount: '-₹350.50',
            date: TODAY,
            account: 'Bank',
            category: 'Groceries',
        });

        transactionsPage.configureLedger({ reset: true });
        transactionsPage.checkLedger({ count: 3, resetVisible: false });
        transactionsPage.checkTransaction('Monthly Salary', { amount: '+₹5,000.00', category: 'Salary' });
        transactionsPage.checkTransaction('Cafe', { amount: '-₹125.00', category: 'Food' });
    });

    /**
     * Test Description: Paginates the transaction ledger across PC, tablet, and phone viewports.
     */
    it('Paginates transaction ledger across PC, tablet, and phone viewports', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 200_000).then(({ id: bankId }) => {
            seed('transactions', {
                date: '2025-12-20',
                kind: 'expense',
                amount: 90_000,
                accountId: bankId,
                category: 'shopping',
                note: 'Winter Coat',
            });
            for (let i = 1; i <= 8; i++) {
                seed('transactions', {
                    date: TODAY,
                    kind: 'expense',
                    amount: 10_000 + i * 100,
                    accountId: bankId,
                    category: 'food',
                    note: `Meal ${i}`,
                });
            }
        });

        appPage.visit('/money');
        transactionsPage.checkLedger({ pager: '1/2' });
        transactionsPage.configureLedger({ page: 'next' });
        transactionsPage.checkLedger({ pager: '2/2' });
        transactionsPage.configureLedger({ page: 'prev' });
        transactionsPage.checkLedger({ pager: '1/2' });

        transactionsPage.configureLedger({ month: 'all' });
        transactionsPage.checkLedger({ month: 'All Months', text: 'Meal 1' });
        transactionsPage.configureLedger({ page: 'next' });
        transactionsPage.checkLedger({ text: ['Winter Coat', 'Meal 8'] });
        transactionsPage.configureLedger({ page: 'prev' });
        transactionsPage.configureLedger({ month: 'current' });

        cy.viewport(768, 1024);
        appPage.checkBook({ mode: 'tablet' });
        transactionsPage.checkLedger({ pager: '1/2' });

        cy.viewport(390, 844);
        appPage.checkBook({ mode: 'phone' });
        transactionsPage.checkLedger({ pager: '1/3' });
    });
});
