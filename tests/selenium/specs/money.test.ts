import { AccountsPage } from '../pages/accountsPage/accountsPage';
import { BookShell } from '../pages/bookShell/bookShell';
import { OverviewPage } from '../pages/overviewPage/overviewPage';
import { RecurringPage } from '../pages/recurringPage/recurringPage';
import { TodayPage } from '../pages/todayPage/todayPage';
import { TransactionsPage } from '../pages/transactionsPage/transactionsPage';
import { readBrowserLocalDay } from '../utils/browser';
import { useBrowser } from '../utils/hooks';

describe('Money', () => {
    const browser = useBrowser();

    // Test Description: income, a purchase and a transfer created via the Money modal create custom accounts,
    // keep account tiles, ledger filters and Dashboard totals in sync, and restore the balance when deleted.
    it('keeps balances, filters and dashboard totals right as money moves', async () => {
        const book = new BookShell(browser());
        const accounts = new AccountsPage(browser());
        const transactions = new TransactionsPage(browser());
        const overview = new OverviewPage(browser());

        await transactions.open();
        const today = await readBrowserLocalDay(browser());

        await transactions.add({
            kind: 'income',
            amount: '2000',
            account: 'Bank',
            newAccount: true,
            category: 'salary',
            note: 'Salary',
        });
        await transactions.add({
            kind: 'expense',
            amount: '250',
            account: 'Wallet',
            newAccount: true,
            category: 'food',
            note: 'Lunch',
        });
        await transactions.add({
            kind: 'transfer',
            amount: '1000',
            account: 'Bank',
            toAccount: 'Wallet',
            category: 'other',
            note: 'Cash withdrawal',
        });

        await accounts.verifyAccounts([
            { name: 'Bank', balance: '₹1,000.00' },
            { name: 'Wallet', balance: '₹750.00' },
        ]);
        await transactions.verifyCount(3);
        await transactions.verifyRowContains('Salary', [today, 'Bank', '+₹2,000.00']);
        await transactions.verifyRowContains('Lunch', [today, 'Wallet', '-₹250.00']);
        await transactions.verifyRowContains('Cash withdrawal', [today, 'Bank → Wallet', '₹1,000.00']);

        await transactions.filterType('expense');
        await transactions.verifyCount(1);
        await transactions.verifyRowContains('Lunch', ['-₹250.00']);
        await transactions.resetFilters();
        await transactions.verifyCount(3);

        await book.turnTo('dashboard', '[data-test="dash-net-worth"]');
        await overview.verifyNetWorth('₹1,750.00');
        await overview.verifyCashFlow('+₹1,750.00');
        await overview.verifyCategoriesContain(['Food', '₹250.00']);

        await book.turnTo('money', '[data-test="ledger-card"]');
        await transactions.delete('Lunch');
        await transactions.verifyCount(2);
        await accounts.verifyAccountBalance('Wallet', '₹1,000.00');

        await book.turnTo('dashboard', '[data-test="dash-net-worth"]');
        await overview.verifyNetWorth('₹2,000.00');
    });

    // Test Description: a recurring bill created from Money appears on Today, records one purchase when
    // marked paid, updates balances and KPIs, and preserves payment history after the bill rule is deleted.
    it('adds a recurring bill, marks it paid on Today and deletes it', async () => {
        const book = new BookShell(browser());
        const accounts = new AccountsPage(browser());
        const transactions = new TransactionsPage(browser());
        const recurring = new RecurringPage(browser());
        const todayPage = new TodayPage(browser());

        await transactions.open();
        const today = await readBrowserLocalDay(browser());

        await transactions.add({
            kind: 'income',
            amount: '5000',
            account: 'Bank',
            newAccount: true,
            category: 'salary',
            note: 'Opening deposit',
        });
        await recurring.add({ name: 'Rent', amount: '1200', every: 'monthly', category: 'rent' }, 'money');

        await book.turnTo('today', '[data-test="bills-card"]');
        await todayPage.verifyKpis('₹0.00', '₹5,000.00');
        await recurring.verifyBillContains('Rent', [`Due ${today}`, 'Monthly', '₹1,200.00', 'Mark Paid']);

        await recurring.markPaid('Rent');
        await recurring.verifyBillContains('Rent', ['PAID ✓', '₹1,200.00']);
        await todayPage.verifyKpis('₹1,200.00', '₹5,000.00');

        await book.turnTo('money', '[data-test="ledger-card"]');
        await accounts.verifyAccountBalance('Bank', '₹3,800.00');
        await transactions.verifyRowContains('Rent', [today, 'Bank', '-₹1,200.00']);

        await book.turnTo('today', '[data-test="bills-card"]');
        await recurring.delete('Rent');
        await recurring.verifyNoPayments();

        await book.turnTo('money', '[data-test="ledger-card"]');
        await accounts.verifyAccountBalance('Bank', '₹3,800.00');
        await transactions.verifyRowContains('Rent', ['-₹1,200.00']);
    });
});
