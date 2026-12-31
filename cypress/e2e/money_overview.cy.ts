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

        transactionsPage.open();
        transactionsPage.verifyLedger({ summary: ['+₹3,000.00', '-₹500.00', '+₹2,500.00'] });

        appPage.goTo('dashboard');
        appPage.verifyChapter('dashboard', 'Dashboard');
        overviewPage.verifySummary({ netWorth: '₹3,500.00', cashFlow: '+₹2,500.00' });
        overviewPage.selectRange('year');
        overviewPage.verifySummary({ cashFlow: '+₹2,500.00' });
    });

    /**
     * Test Description: Holds an initial summary request and confirms reloading or switching chapters still settles consistently.
     */
    it('Stays consistent when switching chapters during slow network requests', TEST_TAG_REGRESSION, () => {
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

        overviewPage.open();
        waitOverviewSummary();
        appPage.goTo('money');
        appPage.verifyChapter('money', 'Money');
        releaseFirst();

        transactionsPage.verifyLedger({ summary: '+₹2,000.00' });
        appPage.goTo('dashboard');
        overviewPage.verifySummary({ netWorth: '₹3,000.00', cashFlow: '+₹2,000.00' });

        const waitReloadSummary = watchRequest('GET', '/api/summary/year', 'reloadSummary');
        cy.reload();
        waitReloadSummary();
        overviewPage.verifySummary({ netWorth: '₹3,000.00', cashFlow: '+₹2,000.00' });
    });
});
