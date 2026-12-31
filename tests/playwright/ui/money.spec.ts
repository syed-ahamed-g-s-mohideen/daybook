import { AccountsPage } from '@pw/pages/accountsPage/accountsPage';
import { DashboardPage } from '@pw/pages/dashboardPage/dashboardPage';
import { MoneyPage } from '@pw/pages/moneyPage/moneyPage';
import { RecurringPage } from '@pw/pages/recurringPage/recurringPage';
import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { TransactionsPage } from '@pw/pages/transactionsPage/transactionsPage';
import type { Api } from '@pw/utils/api';
import { holdRequest } from '@pw/utils/network';
import { TODAY } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';

const seedAccounts = async (api: Api) => {
    const bank = await api.add('accounts', { name: 'Bank', type: 'bank', opening: 100_000 });
    await api.add('accounts', { name: 'Cash', type: 'cash', opening: 0 });
    return bank.id;
};

// Test Description: from nothing: create accounts via modal, add salary, transfer, lunch, recurring rent, pay it, and check balances.
test('a month of money from an empty app', { tag: '@smoke' }, async ({ page }) => {
    test.slow(); // five forms in one journey take WebKit almost the usual 30 seconds
    const accounts = new AccountsPage(page);
    const transactions = new TransactionsPage(page);
    const recurring = new RecurringPage(page);
    const today = new TodayPage(page);
    const dashboard = new DashboardPage(page);

    await transactions.open();
    await transactions.add({
        kind: 'income',
        amount: '50,000',
        customAccount: 'Bank',
        category: 'salary',
        note: 'Pay',
    });
    await transactions.verifyAmount('Pay', '+₹50,000.00');
    await accounts.verifyBalance('Bank', '₹50,000.00');

    await transactions.add({
        kind: 'transfer',
        amount: '5000',
        account: 'Bank',
        customToAccount: 'Cash',
        note: 'ATM',
    });
    await transactions.verifyAmount('ATM', '₹5,000.00');

    await transactions.add({ amount: '1200', account: 'Cash', category: 'food', note: 'Lunch' });
    await transactions.verifyAmount('Lunch', '-₹1,200.00');

    await today.goTo('Today');
    await recurring.add({
        title: 'Rent',
        amount: '15000',
        account: 'Bank',
        every: 'monthly',
        category: 'rent',
        start: TODAY,
    });
    await recurring.pay('Rent');
    await today.verifyMonth('₹16,200.00', '₹50,000.00');

    await dashboard.goTo('Dashboard');
    await dashboard.verifyNetWorth('₹33,800.00');
    await expect(dashboard.selectors.accountsCard).toContainText('Bank');
    await expect(dashboard.selectors.accountsCard).toContainText('₹30,000.00');
    await expect(dashboard.selectors.accountsCard).toContainText('Cash');
    await expect(dashboard.selectors.accountsCard).toContainText('₹3,800.00');
});

// Test Description: an expense with paise lowers the account it was paid from.
test('an expense comes out of the account', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('accounts', { name: 'Savings', type: 'savings', opening: 250_050 });
    const accounts = new AccountsPage(page);
    const transactions = new TransactionsPage(page);
    await accounts.open();
    await accounts.verifyBalance('Savings', '₹2,500.50');

    await transactions.add({ amount: '100.25', account: 'Savings', category: 'health', note: 'Pharmacy' });
    await transactions.verifyAmount('Pharmacy', '-₹100.25');
    await accounts.verifyBalance('Savings', '₹2,400.25');
});

// Test Description: a transfer moves money between accounts and does not count as spending or income.
test('a transfer is not spending', { tag: '@regression' }, async ({ page, api }) => {
    await seedAccounts(api);
    const transactions = new TransactionsPage(page);
    const today = new TodayPage(page);
    await transactions.open();

    await transactions.add({
        kind: 'transfer',
        amount: '400',
        account: 'Bank',
        toAccount: 'Cash',
        note: 'Cash out',
    });
    await transactions.verifyRowContains('Cash out', 'Bank → Cash');

    await today.goTo('Today');
    await today.verifyMonth('₹0.00', '₹0.00');
});

// Test Description: deleting income takes it off the account balance again.
test('income can be recorded and deleted', { tag: '@regression' }, async ({ page, api }) => {
    await seedAccounts(api);
    const accounts = new AccountsPage(page);
    const transactions = new TransactionsPage(page);
    await transactions.open();

    await transactions.add({ kind: 'income', amount: '50', account: 'Cash', category: 'other', note: 'Refund' });
    await transactions.verifyAmount('Refund', '+₹50.00');
    await accounts.verifyBalance('Cash', '₹50.00');

    await transactions.deleteTransaction('Refund');
    await expect(transactions.selectors.ledgerCard).toContainText('No entries for June 2026.');
    await accounts.verifyBalance('Cash', '₹0.00');
});

const WRONG_AMOUNTS = [
    { amount: '12.345', why: 'Enter a valid positive amount.' },
    { amount: '12,50', why: 'Enter a valid positive amount.' },
    { amount: '0', why: 'Enter a valid positive amount.' },
    { amount: '-5', why: 'Enter a valid positive amount.' },
];

for (const { amount, why } of WRONG_AMOUNTS) {
    // Test Description: an invalid amount shows an error inside the modal, keeps inputs, and saves nothing.
    test(`the amount ${amount} is refused`, { tag: '@regression' }, async ({ page, api }) => {
        await seedAccounts(api);
        const transactions = new TransactionsPage(page);
        await transactions.open();

        await transactions.add({ amount, account: 'Bank', note: 'Snack' });

        await expect(transactions.selectors.modalError).toContainText(why);
        await expect(transactions.selectors.noteInput).toHaveValue('Snack');
        expect(await api.list('transactions')).toEqual([]);
    });
}

// Test Description: month switcher filters transactions by month and supports All Months view.
test('transactions are listed by month', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const transactions = new TransactionsPage(page);
    await transactions.open();
    await transactions.verifyRowCount(3);

    await transactions.chooseMonth('May 2026');
    await transactions.verifyRowCount(1);

    await transactions.chooseMonth('March 2026');
    await transactions.verifyRowCount(0);
    await expect(transactions.selectors.ledgerCard).toContainText('No entries for March 2026.');

    await transactions.showAllMonths();
    await transactions.verifyRowCount(5);
});

// Test Description: type and category filters narrow down the Money ledger and Reset clears them.
test('ledger filters narrow by type and category', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const transactions = new TransactionsPage(page);
    await transactions.open();

    await transactions.pickFilterType('expense');
    await transactions.verifyRowCount(2);

    await transactions.pickFilterCategory('groceries');
    await transactions.verifyRowCount(1);
    await expect(transactions.selectors.row('Weekly shop')).toBeVisible();

    await transactions.resetFilters();
    await transactions.verifyRowCount(3);
});

// Test Description: an expense dated in May is saved under May and shown when switching to May.
test('an expense can be backdated', { tag: '@regression' }, async ({ page, api }) => {
    await seedAccounts(api);
    const transactions = new TransactionsPage(page);
    await transactions.open();

    await transactions.add({
        amount: '750',
        account: 'Bank',
        category: 'transport',
        date: '2026-05-20',
        note: 'Cab',
    });
    await transactions.verifyMonthLabel('May 2026');
    await transactions.verifyAmount('Cab', '-₹750.00');
    expect(await api.list('transactions')).toMatchObject([
        { date: '2026-05-20', category: 'transport', kind: 'expense', amount: 75_000 },
    ]);
});

// Test Description: Dashboard aggregates net worth, cash flow, categories, and yearly recurring cost.
test('the dashboard summarizes finances', { tag: '@smoke' }, async ({ page, api }) => {
    await api.loadSample();
    const dashboard = new DashboardPage(page);
    await dashboard.open();

    await dashboard.verifyNetWorth('₹79,250.00');
    await expect(dashboard.selectors.cashFlow).toContainText('+₹57,250.00');
    await expect(dashboard.selectors.categoriesCard).toContainText('Groceries');
    await expect(dashboard.selectors.categoriesCard).toContainText('₹2,300.00');
    await expect(dashboard.selectors.categoriesCard).toContainText('Food');
    await expect(dashboard.selectors.categoriesCard).toContainText('₹450.00');

    await dashboard.selectAccount('Cash');
    await dashboard.verifyNetWorth('₹1,550.00');
    await dashboard.selectRange('all');
    await expect(dashboard.selectors.cashFlow).toContainText('-₹450.00');
});

// Test Description: Mark Paid on Today settles the bill and deleting its ledger entry unpays it again.
test('a payment marked by mistake can be undone', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const recurring = new RecurringPage(page);
    const transactions = new TransactionsPage(page);
    await recurring.open();
    await recurring.verifyDue('Rent', '2026-06-05');
    await recurring.pay('Rent');
    await recurring.verifyPaid('Rent', '2026-06-05');
    await new TodayPage(page).verifyMonth('₹17,750.00', '₹60,000.00');

    await transactions.goTo('Money');
    await transactions.deleteTransaction('Rent');
    await expect(transactions.selectors.row('Rent')).toHaveCount(0);

    await recurring.goTo('Today');
    await recurring.verifyDue('Rent', '2026-06-05');
});

// Test Description: a recurring bill can be added, edited, and deleted from Today.
test('a recurring bill can be added edited and deleted', { tag: '@smoke' }, async ({ page, api }) => {
    await seedAccounts(api);
    const recurring = new RecurringPage(page);
    await recurring.open();

    await recurring.add({
        title: 'Cloud storage',
        amount: '130',
        account: 'Bank',
        every: 'weekly',
        category: 'utilities',
    });
    await recurring.verifySchedule('Cloud storage', 'Weekly');

    await recurring.edit('Cloud storage', { title: 'Cloud backup', amount: '260' });
    await recurring.verifyAmount('Cloud backup', '₹260.00');

    await recurring.deleteBill('Cloud backup');
    await recurring.verifyAbsent('Cloud backup');
});

// Test Description: clicking Mark Paid while the first save is still running records only one transaction.
test('Mark paid pressed twice pays once', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const held = await holdRequest(page, 'POST', '**/api/transactions');
    const recurring = new RecurringPage(page);
    await recurring.open();
    await recurring.verifyDue('Rent', '2026-06-05');

    await recurring.selectors.payButton('Rent').dblclick();
    held.release();

    await recurring.verifyPaid('Rent', '2026-06-05');
    await expect(recurring.selectors.error).toBeHidden();
    expect(held.count).toBe(1);
});

// Test Description: the Month page totals the month, and the year follows a payment without a reload.
test('the month adds up and follows a payment', { tag: '@smoke' }, async ({ page, api }) => {
    await api.loadSample();
    const { selectors } = new MoneyPage(page);
    await page.goto('./#/money/month');
    await expect(selectors.monthTotal('income')).toHaveText('₹60,000.00');
    await expect(selectors.monthTotal('to-pay')).toHaveText('₹16,199.00');

    await selectors.due('Rent').getByRole('button').click();

    await expect(selectors.due('Rent')).toContainText('PAID');
    await expect(selectors.monthTotal('expense')).toHaveText('₹17,750.00');
    await expect(selectors.monthTotal('to-pay')).toHaveText('₹1,199.00');
    await expect(selectors.yearRow('Jun')).toContainText('₹17,750.00');

    await selectors.nextMonth.click();
    await expect(selectors.monthTotal('to-pay')).toHaveText('₹15,000.00');
});

// Test Description: Stop ends a recurring payment today, and what is left to come this year no longer counts.
test('a recurring payment can be stopped', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const { selectors } = new RecurringPage(page);
    await page.goto('./#/money/recurring');
    await expect(selectors.cost).toContainText('₹1,36,199.00');

    await selectors.stopButton('Rent').click();

    await expect(selectors.listed('Rent')).toContainText(`until ${TODAY}`);
    await expect(selectors.stopButton('Rent')).toBeHidden();
    await expect(selectors.cost).not.toContainText('₹1,36,199.00');
});

// Test Description: an account with payments is kept; an unused one goes and the message clears.
test('an account in use is kept', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    await api.add('accounts', { name: 'Spare', type: 'card', opening: 0 });
    const { selectors } = new AccountsPage(page);
    await page.goto('./#/money/accounts');

    await selectors.deleteButton('Bank').click();
    await expect(selectors.error).toContainText('This account has payments. Remove them first.');
    await expect(selectors.listed('Bank')).toContainText('₹77,700.00');

    await selectors.deleteButton('Spare').click();
    await expect(selectors.listed('Spare')).toBeHidden();
    await expect(selectors.error).toBeHidden();
});
