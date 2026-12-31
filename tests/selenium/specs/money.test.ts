import { AccountsPage } from '../pages/accountsPage/accountsPage';
import { OverviewPage } from '../pages/overviewPage/overviewPage';
import { RecurringPage } from '../pages/recurringPage/recurringPage';
import { TodayPage } from '../pages/todayPage/todayPage';
import { TransactionsPage } from '../pages/transactionsPage/transactionsPage';
import { readBrowserLocalDay } from '../utils/browser';
import { useBrowser } from '../utils/hooks';

describe('Money', () => {
    const browser = useBrowser();

    // Test Description: money moves keep tiles, ledger and totals in step.
    it('keeps balances, filters and dashboard totals right as money moves', async () => {
        const accounts = new AccountsPage(browser());
        const transactions = new TransactionsPage(browser());
        const overview = new OverviewPage(browser());

        await transactions.open();
        const today = await readBrowserLocalDay(browser());

        await transactions.addTransaction({
            kind: 'income',
            amount: '2000',
            newAccount: { name: 'Bank' },
            category: 'salary',
            note: 'Salary',
        });
        await transactions.addTransaction({
            amount: '250',
            newAccount: { name: 'Wallet' },
            category: 'food',
            note: 'Lunch',
        });
        await transactions.addTransaction({
            kind: 'transfer',
            amount: '1000',
            account: 'Bank',
            toAccount: 'Wallet',
            note: 'Cash withdrawal',
        });

        await accounts.checkAccounts({
            count: 2,
            accounts: [
                { name: 'Bank', balance: '₹1,000.00' },
                { name: 'Wallet', balance: '₹750.00' },
            ],
        });
        await transactions.checkLedger({ count: 3 });
        await transactions.checkTransaction('Salary', { date: today, account: 'Bank', amount: '+₹2,000.00' });
        await transactions.checkTransaction('Lunch', { date: today, account: 'Wallet', amount: '-₹250.00' });
        await transactions.checkTransaction('Cash withdrawal', {
            date: today,
            account: 'Bank',
            toAccount: 'Wallet',
            amount: '₹1,000.00',
        });

        await transactions.configureLedger({ type: 'expense' });
        await transactions.checkLedger({ count: 1, text: 'Lunch' });
        await transactions.checkTransaction('Lunch', { amount: '-₹250.00' });
        await transactions.configureLedger({ reset: true });
        await transactions.checkLedger({ count: 3 });
        await transactions.configureLedger({ category: 'salary' });
        await transactions.checkLedger({ count: 1 });
        await transactions.checkTransaction('Salary', { amount: '+₹2,000.00' });
        await transactions.configureLedger({ reset: true });

        await transactions.goTo('dashboard');
        await overview.checkSummary({
            netWorth: '₹1,750.00',
            cashFlow: '+₹1,750.00',
            accounts: [
                { name: 'Bank', balance: '₹1,000.00' },
                { name: 'Wallet', balance: '₹750.00' },
            ],
            categories: [{ name: 'Food', amount: '₹250.00' }],
        });

        await overview.goTo('money');
        await transactions.deleteTransaction('Lunch');
        await transactions.checkLedger({ count: 2 });
        await accounts.checkAccounts({ accounts: [{ name: 'Wallet', balance: '₹1,000.00' }] });

        await transactions.goTo('dashboard');
        await overview.checkSummary({ netWorth: '₹2,000.00', cashFlow: '+₹2,000.00' });

        // With a third account, the chosen one is no longer the one offered first.
        await overview.goTo('money');
        await transactions.addTransaction({
            kind: 'transfer',
            amount: '100',
            account: 'Bank',
            newToAccount: { name: 'Savings' },
            note: 'Set aside',
        });
        await transactions.addTransaction({
            kind: 'transfer',
            amount: '50',
            account: 'Bank',
            toAccount: 'Savings',
            note: 'Top up',
        });
        await transactions.checkTransaction('Top up', {
            date: today,
            account: 'Bank',
            toAccount: 'Savings',
            amount: '₹50.00',
        });
        await accounts.checkAccounts({
            count: 3,
            accounts: [
                { name: 'Bank', balance: '₹850.00' },
                { name: 'Savings', balance: '₹150.00' },
            ],
        });
    });

    // Test Description: a paid bill's history outlives the bill.
    it('adds a recurring bill, marks it paid on Today and deletes it', async () => {
        const accounts = new AccountsPage(browser());
        const transactions = new TransactionsPage(browser());
        const recurring = new RecurringPage(browser());
        const todayPage = new TodayPage(browser());

        await transactions.open();
        const today = await readBrowserLocalDay(browser());

        await transactions.addTransaction({
            kind: 'income',
            amount: '5000',
            newAccount: { name: 'Bank' },
            category: 'salary',
            note: 'Opening deposit',
        });
        await recurring.addBill(
            { title: 'Rent', amount: '1200', every: 'monthly', category: 'rent' },
            { from: 'money' },
        );

        await transactions.goTo('today');
        await todayPage.checkToday({ spent: '₹0.00', received: '₹5,000.00' });
        await recurring.checkBills({ count: 1, text: 'Rent' });
        await recurring.checkBill('Rent', { due: today, every: 'monthly', amount: '₹1,200.00', isPaid: false });

        await recurring.configureBills({ pay: ['Rent'] });
        await recurring.checkBill('Rent', { amount: '₹1,200.00', isPaid: true });
        await todayPage.checkToday({ spent: '₹1,200.00', received: '₹5,000.00' });

        await todayPage.goTo('money');
        await accounts.checkAccounts({ accounts: [{ name: 'Bank', balance: '₹3,800.00' }] });
        await transactions.checkTransaction('Rent', { date: today, account: 'Bank', amount: '-₹1,200.00' });

        await transactions.goTo('today');
        await recurring.configureBills({ remove: ['Rent'] });
        await recurring.checkBills({ count: 0 });

        await todayPage.goTo('money');
        await accounts.checkAccounts({ accounts: [{ name: 'Bank', balance: '₹3,800.00' }] });
        await transactions.checkTransaction('Rent', { amount: '-₹1,200.00' });
    });
});
