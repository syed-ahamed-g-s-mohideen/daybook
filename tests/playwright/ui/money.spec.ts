import { AccountsPage } from '@pw/pages/accountsPage/accountsPage';
import { MonthPage } from '@pw/pages/monthPage/monthPage';
import { OverviewPage } from '@pw/pages/overviewPage/overviewPage';
import { RecurringPage } from '@pw/pages/recurringPage/recurringPage';
import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { TransactionsPage } from '@pw/pages/transactionsPage/transactionsPage';
import type { Api } from '@pw/utils/api';
import { holdRequest } from '@pw/utils/network';
import { TODAY } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';
import { SAMPLE, sampleTotals } from '../../sample';

/**
 * Stores a bank account with money on it and an empty cash account.
 * @param api - API of the test's workspace.
 * @returns The id of the bank account.
 */
const seedAccounts = async (api: Api) => {
    const bank = await api.add('accounts', { name: 'Bank', type: 'bank', opening: 100_000 });
    await api.add('accounts', { name: 'Cash', type: 'cash', opening: 0 });
    return bank.id;
};

// Test Description: from an empty journal to checked balances.
test('a month of money from an empty app', { tag: '@smoke' }, async ({ page }) => {
    test.slow(); // five forms in one journey take WebKit almost the usual 30 seconds
    const accounts = new AccountsPage(page);
    const transactions = new TransactionsPage(page);
    const recurring = new RecurringPage(page);
    const today = new TodayPage(page);
    const overview = new OverviewPage(page);

    await transactions.visit('/money');
    await transactions.addTransaction({
        kind: 'income',
        amount: '50,000',
        newAccount: { name: 'Bank' },
        category: 'salary',
        note: 'Pay',
    });
    await transactions.checkTransaction('Pay', { amount: '+₹50,000.00', date: TODAY, account: 'Bank' });
    await accounts.checkAccounts({ count: 1, accounts: [{ name: 'Bank', balance: '₹50,000.00' }] });

    await transactions.addTransaction({
        kind: 'transfer',
        amount: '5000',
        account: 'Bank',
        newToAccount: { name: 'Cash' },
        note: 'ATM',
    });
    await transactions.checkTransaction('ATM', {
        amount: '₹5,000.00',
        date: TODAY,
        account: 'Bank',
        toAccount: 'Cash',
    });

    await transactions.addTransaction({ amount: '1200', account: 'Cash', category: 'food', note: 'Lunch' });
    await transactions.checkTransaction('Lunch', { amount: '-₹1,200.00', date: TODAY, account: 'Cash' });
    await accounts.checkAccounts({
        count: 2,
        accounts: [
            { name: 'Bank', balance: '₹45,000.00' },
            { name: 'Cash', balance: '₹3,800.00' },
        ],
    });

    await today.goTo('Today');
    await recurring.addBill({
        title: 'Rent',
        amount: '15000',
        account: 'Bank',
        every: 'monthly',
        category: 'rent',
        due: TODAY,
    });
    await recurring.checkBill('Rent', { amount: '₹15,000.00', due: TODAY, every: 'monthly', isPaid: false });
    await recurring.configureBills({ pay: ['Rent'] });
    await recurring.checkBill('Rent', { due: TODAY, isPaid: true });
    await today.checkToday({ spent: '₹16,200.00', received: '₹50,000.00' });

    await overview.goTo('Dashboard');
    await overview.checkSummary({
        netWorth: '₹33,800.00',
        accounts: [
            { name: 'Bank', balance: '₹30,000.00' },
            { name: 'Cash', balance: '₹3,800.00' },
        ],
    });
});

// Test Description: an expense with paise lowers the account it was paid from.
test('an expense comes out of the account', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('accounts', { name: 'Savings', type: 'savings', opening: 250_050 });
    const accounts = new AccountsPage(page);
    const transactions = new TransactionsPage(page);
    await accounts.visit('/money');
    await accounts.checkAccounts({ accounts: [{ name: 'Savings', balance: '₹2,500.50' }] });

    await transactions.addTransaction({ amount: '100.25', account: 'Savings', category: 'health', note: 'Pharmacy' });
    await transactions.checkTransaction('Pharmacy', { amount: '-₹100.25', date: TODAY, account: 'Savings' });
    await accounts.checkAccounts({ accounts: [{ name: 'Savings', balance: '₹2,400.25' }] });
    expect(await api.list('transactions')).toMatchObject([{ kind: 'expense', amount: 10_025, category: 'health' }]);
});

// Test Description: a transfer is neither spending nor income.
test('a transfer is not spending', { tag: '@regression' }, async ({ page, api }) => {
    await seedAccounts(api);
    await api.add('accounts', { name: 'Wallet', type: 'cash', opening: 0 }); // not the account offered first
    const accounts = new AccountsPage(page);
    const transactions = new TransactionsPage(page);
    const today = new TodayPage(page);
    await transactions.visit('/money');

    await transactions.addTransaction({
        kind: 'transfer',
        amount: '400',
        account: 'Bank',
        toAccount: 'Wallet',
        note: 'Cash out',
    });
    await transactions.checkTransaction('Cash out', {
        amount: '₹400.00',
        date: TODAY,
        account: 'Bank',
        toAccount: 'Wallet',
    });
    await accounts.checkAccounts({
        accounts: [
            { name: 'Bank', balance: '₹600.00' },
            { name: 'Cash', balance: '₹0.00' },
            { name: 'Wallet', balance: '₹400.00' },
        ],
    });

    await today.goTo('Today');
    await today.checkToday({ spent: '₹0.00', received: '₹0.00' });
});

// Test Description: deleting income takes it off the account balance again.
test('income can be recorded and deleted', { tag: '@regression' }, async ({ page, api }) => {
    await seedAccounts(api);
    const accounts = new AccountsPage(page);
    const transactions = new TransactionsPage(page);
    await transactions.visit('/money');

    await transactions.addTransaction({
        kind: 'income',
        amount: '50',
        account: 'Cash',
        category: 'other',
        note: 'Refund',
    });
    await transactions.checkTransaction('Refund', { amount: '+₹50.00', date: TODAY, account: 'Cash' });
    await accounts.checkAccounts({ accounts: [{ name: 'Cash', balance: '₹50.00' }] });

    await transactions.deleteTransaction('Refund');
    await transactions.checkLedger({ count: 0, text: 'No entries for June 2026.' });
    await accounts.checkAccounts({ accounts: [{ name: 'Cash', balance: '₹0.00' }] });
    expect(await api.list('transactions')).toEqual([]);
});

// Test Description: an edit moves money between accounts.
test('an edit moves the money to the other account', { tag: '@regression' }, async ({ page, api }) => {
    await seedAccounts(api);
    const accounts = new AccountsPage(page);
    const transactions = new TransactionsPage(page);
    await transactions.visit('/money');
    await transactions.addTransaction({ amount: '250', account: 'Bank', category: 'food', note: 'Dinner' });

    await transactions.openEntry('Dinner');
    await transactions.modal.checkTransactionForm({
        kind: 'expense',
        amount: '250.00',
        account: 'Bank',
        category: 'food',
        date: TODAY,
        note: 'Dinner',
    });
    await transactions.modal.configureTransaction({ amount: '300', account: 'Cash' });
    await transactions.modal.submit();

    await transactions.checkTransaction('Dinner', { amount: '-₹300.00', date: TODAY, account: 'Cash' });
    await accounts.checkAccounts({
        accounts: [
            { name: 'Bank', balance: '₹1,000.00' },
            { name: 'Cash', balance: '-₹300.00' },
        ],
    });
});

const WRONG_AMOUNTS = [
    { amount: '12.345', why: 'Enter a valid positive amount.' },
    { amount: '12,50', why: 'Enter a valid positive amount.' },
    { amount: '0', why: 'Enter a valid positive amount.' },
    { amount: '-5', why: 'Enter a valid positive amount.' },
];

for (const { amount, why } of WRONG_AMOUNTS) {
    // Test Description: an invalid amount is refused in the dialog.
    test(`the amount ${amount} is refused`, { tag: '@regression' }, async ({ page, api }) => {
        await seedAccounts(api);
        const transactions = new TransactionsPage(page);
        await transactions.visit('/money');

        await transactions.addTransaction(
            { amount, account: 'Bank', note: 'Snack' },
            { submit: { heading: 'New Transaction', error: why } },
        );
        await transactions.modal.checkTransactionForm({ amount, account: 'Bank', note: 'Snack' });
        expect(await api.list('transactions')).toEqual([]);
    });
}

// Test Description: the month switcher and All Months.
test('transactions are listed by month', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const transactions = new TransactionsPage(page);
    await transactions.visit('/money');
    await transactions.checkLedger({ month: 'June 2026', total: 21 });

    await transactions.configureLedger({ month: 'prev' });
    await transactions.checkLedger({ month: 'May 2026', total: 1 });

    await transactions.configureLedger({ month: 'prev' });
    await transactions.configureLedger({ month: 'prev' });
    await transactions.checkLedger({ month: 'March 2026', total: 0, text: 'No entries for March 2026.' });

    await transactions.configureLedger({ month: 'all' });
    await transactions.checkLedger({ month: 'All Months', total: 23 });

    await transactions.configureLedger({ month: 'current' });
    await transactions.checkLedger({ month: 'June 2026', total: 21 });
});

// Test Description: filters narrow the ledger; Reset clears them.
test('ledger filters narrow by type and category', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const transactions = new TransactionsPage(page);
    await transactions.visit('/money');
    await transactions.checkLedger({ resetVisible: false });

    await transactions.configureLedger({ type: 'expense' });
    await transactions.checkLedger({ total: 20, resetVisible: true });

    await transactions.configureLedger({ category: 'groceries' });
    await transactions.checkLedger({ total: 3, text: SAMPLE.purchase });

    await transactions.configureLedger({ reset: true });
    await transactions.checkLedger({ total: 21, resetVisible: false });
});

// Test Description: a May expense is saved under May.
test('an expense can be backdated', { tag: '@regression' }, async ({ page, api }) => {
    await seedAccounts(api);
    const transactions = new TransactionsPage(page);
    await transactions.visit('/money');

    await transactions.addTransaction({
        amount: '750',
        account: 'Bank',
        category: 'transport',
        date: '2026-05-20',
        note: 'Cab',
    });
    await transactions.checkLedger({ month: 'May 2026' });
    await transactions.checkTransaction('Cab', { amount: '-₹750.00', date: '2026-05-20', account: 'Bank' });
    expect(await api.list('transactions')).toMatchObject([
        { date: '2026-05-20', category: 'transport', kind: 'expense', amount: 75_000 },
    ]);
});

// Test Description: the Dashboard adds up all totals.
test('the dashboard summarizes finances', { tag: '@smoke' }, async ({ page, api }) => {
    await api.loadSample();
    const overview = new OverviewPage(page);
    await overview.visit('/dashboard');

    await overview.checkSummary(SAMPLE.dashboard);

    await overview.configureOverview({ account: SAMPLE.cash });
    await overview.checkSummary({ netWorth: SAMPLE.cashOnly.netWorth });
    await overview.configureOverview({ range: 'all' });
    await overview.checkSummary(SAMPLE.cashOnly);
});

// Test Description: deleting a bill's payment unpays it.
test('a payment marked by mistake can be undone', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const recurring = new RecurringPage(page);
    const transactions = new TransactionsPage(page);
    const today = new TodayPage(page);
    await recurring.visit();
    await recurring.checkBill(SAMPLE.bill.rent, { due: SAMPLE.rentDue, isPaid: false });
    await recurring.configureBills({ pay: [SAMPLE.bill.rent] });
    await today.checkToday(sampleTotals({ paid: 'rent' }));
    // A paid bill goes to the end of the list, which is written on the next spread.
    await today.turnBook({ spreads: 1 });
    await recurring.checkBill(SAMPLE.bill.rent, { due: SAMPLE.rentDue, isPaid: true });

    await transactions.goTo('Money');
    await transactions.configureLedger({ category: 'rent' });
    await transactions.checkLedger({ total: 1 });
    await transactions.deleteTransaction(SAMPLE.bill.rent);

    await today.goTo('Today');
    await recurring.checkBill(SAMPLE.bill.rent, { due: SAMPLE.rentDue, isPaid: false });
    await today.checkToday(sampleTotals());
});

// Test Description: a recurring bill can be added, edited, and deleted from Today.
test('a recurring bill can be added edited and deleted', { tag: '@smoke' }, async ({ page, api }) => {
    await seedAccounts(api);
    const recurring = new RecurringPage(page);
    await recurring.visit();

    await recurring.addBill({
        title: 'Cloud storage',
        amount: '130',
        account: 'Bank',
        every: 'weekly',
        category: 'utilities',
    });
    await recurring.checkBill('Cloud storage', { amount: '₹130.00', due: TODAY, every: 'weekly' });

    await recurring.openBill('Cloud storage');
    await recurring.modal.checkBillForm({
        title: 'Cloud storage',
        amount: '130.00',
        every: 'weekly',
        category: 'utilities',
        account: 'Bank',
        due: TODAY,
        end: '',
    });
    await recurring.modal.configureBill({ title: 'Cloud backup', amount: '260' });
    await recurring.modal.submit();
    await recurring.checkBill('Cloud backup', { amount: '₹260.00', due: TODAY, every: 'weekly' });

    await recurring.configureBills({ remove: ['Cloud backup'] });
    await recurring.checkBills({ count: 0, text: 'No recurring bills' });
    expect(await api.list('recurring')).toEqual([]);
});

// Test Description: a double Mark Paid records one payment.
test('Mark paid pressed twice pays once', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const before = (await api.list('transactions')).length;
    const held = await holdRequest(page, 'POST', '**/api/transactions');
    const recurring = new RecurringPage(page);
    await recurring.visit();
    await recurring.checkBill(SAMPLE.bill.rent, { due: SAMPLE.rentDue, isPaid: false });

    await recurring.configureBills({ pay: [SAMPLE.bill.rent], times: 2 });
    held.release();
    await recurring.turnBook({ spreads: 1 });

    await recurring.checkBill(SAMPLE.bill.rent, { due: SAMPLE.rentDue, isPaid: true });
    await recurring.checkPage({ error: false });
    expect(held.count).toBe(1);
    expect(await api.list('transactions')).toHaveLength(before + 1);
});

// Test Description: the Month page follows a payment at once.
test('the month adds up and follows a payment', { tag: '@smoke' }, async ({ page, api }) => {
    await api.loadSample();
    const month = new MonthPage(page);
    await month.visit('/money/month');
    await month.checkMonth({ month: '2026-06', totals: { income: SAMPLE.income, 'to-pay': SAMPLE.toPay } });

    await month.configureMonth({ pay: [SAMPLE.bill.rent] });

    await expect(month.selectors.due(SAMPLE.bill.rent)).toContainText('PAID');
    await month.checkMonth({
        totals: { expense: sampleTotals({ paid: 'rent' }).spent, 'to-pay': SAMPLE.toPayAfterRent },
        year: '2026',
    });
    await expect(month.selectors.yearRow('Jun')).toContainText(sampleTotals({ paid: 'rent' }).spent);

    await month.configureMonth({ step: ['Next'] });
    await month.checkMonth({ month: '2026-07', totals: { 'to-pay': SAMPLE.toPayNextMonth } });
});

// Test Description: Stop ends a payment from today.
test('a recurring payment can be stopped', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const recurring = new RecurringPage(page);
    await recurring.visit('/money/recurring');
    await expect(recurring.selectors.cost).toContainText(SAMPLE.yearlyCost);
    await recurring.checkListed('expense', SAMPLE.bill.rent, { canStop: true });

    await recurring.configureBills({ stop: [SAMPLE.bill.rent] });

    await recurring.checkListed('expense', SAMPLE.bill.rent, { schedule: `until ${TODAY}`, canStop: false });
    await expect(recurring.selectors.cost).not.toContainText(SAMPLE.yearlyCost);
    expect((await api.list('recurring')).find((rule) => rule.name === SAMPLE.bill.rent)).toMatchObject({ end: TODAY });
});

// Test Description: only an unused account can be deleted.
test('an account in use is kept', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    await api.add('accounts', { name: 'Spare', type: 'card', opening: 0 });
    const accounts = new AccountsPage(page);
    await accounts.visit('/money/accounts');

    await accounts.deleteAccount(SAMPLE.bank, { isDeleted: false });
    await accounts.checkPage({ error: 'This account has payments. Remove them first.' });
    await accounts.checkAccountList({ accounts: [{ name: SAMPLE.bank, type: 'Bank', balance: SAMPLE.bankBalance }] });

    // The first page of accounts is full, so the new one is written on the next spread.
    await accounts.turnBook({ spreads: 1 });
    await accounts.deleteAccount('Spare');
    await accounts.checkPage({ error: false });
});

// Test Description: adds and renames an account.
test('an account can be added and edited', { tag: '@regression' }, async ({ page, api }) => {
    const accounts = new AccountsPage(page);
    await accounts.visit('/money/accounts');

    await accounts.addAccount({ name: 'Cash box', type: 'cash', opening: '250.50' });
    await accounts.checkAccountList({
        count: 1,
        total: '₹250.50',
        accounts: [{ name: 'Cash box', type: 'Cash', balance: '₹250.50' }],
    });

    await accounts.editAccount('Cash box', { name: 'Purse', opening: '-300' });
    await accounts.checkAccountList({
        count: 1,
        total: '-₹300.00',
        accounts: [{ name: 'Purse', type: 'Cash', balance: '-₹300.00' }],
    });
    expect(await api.list('accounts')).toMatchObject([{ name: 'Purse', type: 'cash', opening: -30_000 }]);
});
