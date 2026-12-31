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

        transactionsPage.open();
        transactionsPage.verifyLedger({ month: 'January 2026', text: 'January Lunch' });

        transactionsPage.switchMonth('prev');
        transactionsPage.verifyLedger({ month: 'December 2025', text: 'Winter Coat', summary: '-₹900.00' });

        transactionsPage.switchMonth('all');
        transactionsPage.verifyLedger({ month: 'All Months', text: ['January Lunch', 'Winter Coat'] });

        transactionsPage.switchMonth('next');
        transactionsPage.verifyLedger({ month: 'February 2026' });
        transactionsPage.switchMonth('current');
        transactionsPage.verifyLedger({ month: 'January 2026' });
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

        transactionsPage.open();
        transactionsPage.verifyLedger({ count: 3 });

        transactionsPage.toggleTypeMenu();
        transactionsPage.verifyLedger({ typeMenuOpen: true });
        transactionsPage.clickOutsideFilterMenu();
        transactionsPage.verifyLedger({ typeMenuOpen: false, resetVisible: false });

        transactionsPage.toggleTypeMenu();
        transactionsPage.toggleTypeMenu();
        transactionsPage.verifyLedger({ typeMenuOpen: false });
        transactionsPage.toggleCategoryMenu();
        transactionsPage.verifyLedger({ categoryMenuOpen: true });
        transactionsPage.toggleCategoryMenu();
        transactionsPage.verifyLedger({ categoryMenuOpen: false });

        transactionsPage.filter({ type: 'expense' });
        transactionsPage.verifyLedger({ resetVisible: true, count: 2 });

        transactionsPage.filter({ category: 'groceries' });
        transactionsPage.verifyLedger({ count: 1, text: 'Supermarket' });

        transactionsPage.resetFilters();
        transactionsPage.verifyLedger({ count: 3 });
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

        transactionsPage.open();
        transactionsPage.verifyLedger({ pager: '1/2' });
        transactionsPage.turnPage('next');
        transactionsPage.verifyLedger({ pager: '2/2' });
        transactionsPage.turnPage('prev');
        transactionsPage.verifyLedger({ pager: '1/2' });

        transactionsPage.switchMonth('all');
        transactionsPage.verifyLedger({ month: 'All Months', text: 'Meal 1' });
        transactionsPage.turnPage('next');
        transactionsPage.verifyLedger({ text: ['Winter Coat', 'Meal 8'] });
        transactionsPage.turnPage('prev');
        transactionsPage.switchMonth('current');

        cy.viewport(768, 1024);
        appPage.verifyMode('tablet');
        transactionsPage.verifyLedger({ pager: '1/2' });

        cy.viewport(390, 844);
        appPage.verifyMode('phone');
        transactionsPage.verifyLedger({ pager: '1/3' });
    });
});
