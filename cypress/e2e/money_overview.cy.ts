import appPage from '@support/pages/appPage/appPage';
import overviewPage from '@support/pages/overviewPage/overviewPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';
import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { holdFirst, watchRequest } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Money Overview Sync', () => {
    /**
     * Test Description: Keeps Dashboard overview totals and account/range filters synchronized with Money ledger entries.
     */
    it('Keeps overview totals and account/range filters synced with Money', TEST_TAG_SMOKE, () => {
        seedAccount('Bank', 100_000).then(({ id: bank }) => {
            seed('transactions', {
                date: TODAY,
                kind: 'income',
                amount: 300_000,
                accountId: bank,
                category: 'salary',
                note: 'Paycheck',
            });
            seed('transactions', {
                date: TODAY,
                kind: 'expense',
                amount: 50_000,
                accountId: bank,
                category: 'food',
                note: 'Groceries',
            });
        });

        appPage.visit('/money');
        transactionsPage.checkLedger({ summary: ['+₹3,000.00', '-₹500.00', '+₹2,500.00'] });

        appPage.goTo('dashboard');
        appPage.checkChapter('dashboard', 'Dashboard');
        overviewPage.checkSummary({
            netWorth: '₹3,500.00',
            cashFlow: '+₹2,500.00',
            accounts: [{ name: 'Bank', balance: '₹3,500.00' }],
            categories: [{ name: 'Food', amount: '₹500.00' }],
        });
        overviewPage.configureOverview({ range: 'year' });
        overviewPage.checkSummary({ cashFlow: '+₹2,500.00' });
    });

    /**
     * Test Description: Shows the same totals on both pages while one list is still on its way, and after a reload.
     */
    it('Shows the same totals while one list loads slowly and after a reload', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000).then(({ id: bank }) => {
            seed('transactions', {
                date: TODAY,
                kind: 'income',
                amount: 200_000,
                accountId: bank,
                category: 'salary',
                note: 'Bonus',
            });
        });

        const waitOverviewSummary = watchRequest('GET', '/api/summary/year', 'yearSummary');
        const releaseFirst = holdFirst('GET', '/api/transactions');

        appPage.visit('/dashboard');
        waitOverviewSummary();
        appPage.goTo('money');
        appPage.checkChapter('money', 'Money');
        releaseFirst();

        transactionsPage.checkLedger({ summary: '+₹2,000.00' });
        appPage.goTo('dashboard');
        overviewPage.checkSummary({ netWorth: '₹3,000.00', cashFlow: '+₹2,000.00' });

        const waitReloadSummary = watchRequest('GET', '/api/summary/year', 'reloadSummary');
        cy.reload();
        waitReloadSummary();
        overviewPage.checkSummary({ netWorth: '₹3,000.00', cashFlow: '+₹2,000.00' });
    });
});
