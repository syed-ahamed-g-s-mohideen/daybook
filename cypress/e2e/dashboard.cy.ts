import appPage from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import overviewPage from '@support/pages/overviewPage/overviewPage';
import recurringPage from '@support/pages/recurringPage/recurringPage';
import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Chapter 02: Dashboard', () => {
    /**
     * Test Description: Displays empty messages before any accounts, transactions, or recurring bills exist.
     */
    it('Shows empty states when no data exists', TEST_TAG_REGRESSION, () => {
        appPage.visit('/dashboard');
        overviewPage.checkSummary({
            netWorth: '₹0.00',
            cashFlow: '+₹0.00',
            accounts: ['No accounts yet.'],
            leftText: 'No monthly expenses yet.',
            categories: ['No expenses in January 2026.'],
            rightText: 'No recurring bills configured',
        });
        overviewPage.checkSummary({ rightText: 'No expenses in this period.' });
    });

    /**
     * Test Description: Summarizes multi-account net worth, cash flow, trend, categories, top expenses, recurring summary, and filters by account.
     */
    it('Computes multi-account overview and filters by individual account', TEST_TAG_SMOKE, () => {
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
                    note: '',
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
                seed('recurring', {
                    name: 'Internet',
                    kind: 'expense',
                    amount: 99_900,
                    accountId: bank,
                    category: 'utilities',
                    every: 'monthly',
                    start: '2026-01-05',
                });
            });
        });

        appPage.visit('/dashboard');
        overviewPage.checkSummary({
            netWorth: '₹4,600.00',
            cashFlow: '+₹3,500.00',
            accounts: [
                { name: 'Bank', balance: '₹4,300.00' },
                { name: 'Cash', balance: '₹300.00' },
            ],
            categories: [
                { name: 'Rent', amount: '₹1,200.00' },
                { name: 'Food', amount: '₹300.00' },
            ],
            rightText: '1 bill',
        });

        overviewPage.configureOverview({ account: 'Cash' });
        overviewPage.checkSummary({
            netWorth: '₹300.00',
            cashFlow: '-₹300.00',
            categories: [{ name: 'Food', amount: '₹300.00' }],
        });

        overviewPage.configureOverview({ account: 'All' });
        overviewPage.checkSummary({ netWorth: '₹4,600.00' });
    });

    /**
     * Test Description: Filters dashboard metrics across month, 3-month, year, all-time, and custom date ranges (including inverted dates and year-boundary calendar shifts).
     */
    it('Filters spending by date range presets and custom calendar range', TEST_TAG_REGRESSION, () => {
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
                note: 'May Lunch',
            });
            seed('recurring', {
                name: 'Rent',
                kind: 'expense',
                amount: 90_000,
                accountId: bank,
                category: 'rent',
                every: 'monthly',
                start: '2026-01-05',
            });
            seed('recurring', {
                name: 'Gym',
                kind: 'expense',
                amount: 20_000,
                accountId: bank,
                category: 'health',
                every: 'monthly',
                start: '2026-01-10',
            });
        });

        appPage.visit('/dashboard');
        overviewPage.checkSummary({ cashFlow: '-₹400.00', rightText: '2 bills' });

        overviewPage.configureOverview({ range: '3m' });
        overviewPage.checkSummary({ cashFlow: '-₹1,300.00' });

        overviewPage.configureOverview({ range: 'year' });
        overviewPage.checkSummary({ cashFlow: '-₹400.00' });

        overviewPage.configureOverview({ range: 'all' });
        overviewPage.checkSummary({ cashFlow: '-₹1,500.00' });

        overviewPage.configureOverview({ range: 'custom' });
        modalPage.openCalendar('dashFrom');
        modalPage.closeCalendar('dashFrom');
        overviewPage.configureOverview({ from: '2025-11-01' }); // the calendar pages back into last year
        modalPage.checkPicker('dashFrom', { choice: '01 Nov 2025' });

        modalPage.openCalendar('dashTo');
        modalPage.closeCalendarDone('dashTo');
        modalPage.openCalendar('dashTo');
        overviewPage.configureOverview({ clickOutside: true });
        overviewPage.configureOverview({ to: '2025-11-30' });
        overviewPage.checkSummary({ cashFlow: '-₹900.00' });

        overviewPage.configureOverview({ from: '2026-01-15' }); // later than the last day
        overviewPage.checkSummary({ cashFlow: '-₹400.00' });

        recurringPage.addBill({}, { from: 'dashboard', submit: false });
        modalPage.checkDialog({ heading: 'New Recurring Payment' });
        modalPage.dismiss();

        cy.viewport(768, 1024);
        appPage.checkBook({ mode: 'tablet' });
        overviewPage.checkSummary({ netWorth: '-₹500.00' });
    });

    /**
     * Test Description: The yearly line names its year and counts only expenses that fall in it.
     */
    it('Counts only the bills of this year', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank').then(({ id: accountId }) => {
            const monthly = { category: 'other', amount: 100_000, every: 'monthly', accountId };
            seed('recurring', { ...monthly, name: 'Rent', kind: 'expense', start: '2026-01-05' });
            seed('recurring', { ...monthly, name: 'Salary', kind: 'income', start: '2026-01-05' });
            seed('recurring', { ...monthly, name: 'Loan', kind: 'expense', start: '2025-01-05', end: '2025-12-05' });
        });

        appPage.visit('/dashboard');

        overviewPage.checkSummary({ rightText: '₹12,000.00 in 2026 (₹1,000.00/mo average across 1 bill)' });
    });
});
