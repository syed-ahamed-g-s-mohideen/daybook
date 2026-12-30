import type { Page } from '@playwright/test';
import { AccountsPage } from '@pw/pages/accountsPage/accountsPage';
import { MoneyPage } from '@pw/pages/moneyPage/moneyPage';
import { RecurringPage } from '@pw/pages/recurringPage/recurringPage';
import { TransactionsPage } from '@pw/pages/transactionsPage/transactionsPage';
import type { Api } from '@pw/utils/api';
import { holdRequest } from '@pw/utils/network';
import { TODAY } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';

const hasNativeMonthPicker = (page: Page) =>
    page.locator('[data-test="month"]').evaluate((input) => (input as HTMLInputElement).type === 'month');

// A bank account with 1,000 and an empty cash box.
const seedAccounts = async (api: Api) => {
    const bank = await api.add('accounts', { name: 'Bank', type: 'bank', opening: 100_000 });
    await api.add('accounts', { name: 'Cash', type: 'cash', opening: 0 });
    return bank.id;
};

// Test Description: from nothing: accounts, salary, cash, lunch and rent, then check every figure.
test('a month of money from an empty app', { tag: '@smoke' }, async ({ page }) => {
    const accounts = new AccountsPage(page);
    const transactions = new TransactionsPage(page);
    const recurring = new RecurringPage(page);
    const money = new MoneyPage(page);

    // --- Step 1: Open two accounts ---
    await accounts.open();
    await expect(accounts.selectors.empty).toHaveText('Add an account to start recording money.');
    await accounts.add('Bank', 'bank', '10,000');
    await accounts.verifyBalance('Bank', '₹10,000.00');
    await accounts.add('Cash', 'cash', '0');
    await accounts.verifyBalance('Cash', '₹0.00');

    // --- Step 2: Record income, a transfer and a purchase ---
    await money.openTab('Transactions');
    await transactions.add({ kind: 'income', amount: '50,000', account: 'Bank', category: 'salary', note: 'Pay' });
    await transactions.verifyAmount('Pay', '+₹50,000.00');
    await transactions.add({ kind: 'transfer', amount: '5000', account: 'Bank', toAccount: 'Cash', note: 'ATM' });
    await transactions.verifyAmount('ATM', '₹5,000.00');
    await transactions.add({ amount: '1200', account: 'Cash', category: 'food', note: 'Lunch' });
    await transactions.verifyAmount('Lunch', '-₹1,200.00');

    // --- Step 3: Add the rent, pay it and check the totals ---
    await money.openTab('Recurring');
    await recurring.add({ name: 'Rent', amount: '15000', account: 'Bank' });
    await recurring.verifySchedule('Rent', `Monthly from ${TODAY}`);

    await money.openTab('Overview');
    await money.pay('Rent');
    await money.verifyTotals({
        received: '₹50,000.00',
        spent: '₹16,200.00',
        leftOver: '₹33,800.00',
        stillToPay: '₹0.00',
    });

    // --- Step 4: Both balances follow ---
    await money.openTab('Accounts');
    await accounts.verifyBalance('Bank', '₹40,000.00');
    await accounts.verifyBalance('Cash', '₹3,800.00');
});

// Test Description: an expense with paise lowers the account it was paid from.
test('an expense comes out of the account', { tag: '@regression' }, async ({ page }) => {
    const accounts = new AccountsPage(page);
    const transactions = new TransactionsPage(page);
    await accounts.open();
    await accounts.add('Savings', 'savings', '2,500.50');
    await accounts.verifyBalance('Savings', '₹2,500.50');

    await transactions.open();
    await transactions.add({ amount: '100.25', account: 'Savings', category: 'health', note: 'Pharmacy' });
    await transactions.verifyAmount('Pharmacy', '-₹100.25');

    await accounts.open();
    await accounts.verifyBalance('Savings', '₹2,400.25');
});

// Test Description: a transfer moves money and is not counted as spending or income.
test('a transfer is not spending', { tag: '@regression' }, async ({ page, api }) => {
    await seedAccounts(api);
    const transactions = new TransactionsPage(page);
    const money = new MoneyPage(page);
    await transactions.open();

    await transactions.add({ kind: 'transfer', amount: '400', account: 'Bank', toAccount: 'Cash', note: 'Cash out' });
    await expect(transactions.selectors.row('Cash out')).toContainText('Bank to Cash');

    await money.open();
    await money.verifyTotals({ received: '₹0.00', spent: '₹0.00', leftOver: '₹0.00', stillToPay: '₹0.00' });
});

// Test Description: deleting income takes it off the balance again.
test('income can be recorded and deleted', { tag: '@regression' }, async ({ page, api }) => {
    await seedAccounts(api);
    const transactions = new TransactionsPage(page);
    const accounts = new AccountsPage(page);
    await transactions.open();

    await transactions.add({ kind: 'income', amount: '50', account: 'Cash', category: 'other', note: 'Refund' });
    await transactions.verifyAmount('Refund', '+₹50.00');
    await transactions.deleteTransaction('Refund');
    await expect(transactions.selectors.empty).toHaveText('No transactions in this month.');

    await accounts.open();
    await accounts.verifyBalance('Cash', '₹0.00');
});

const WRONG_AMOUNTS = [
    { amount: '12.345', why: 'Enter an amount such as 250 or 250.50' },
    { amount: '12,50', why: 'Enter an amount such as 250 or 250.50' },
    { amount: '0', why: 'amount:' },
    { amount: '-5', why: 'amount:' },
];

for (const { amount, why } of WRONG_AMOUNTS) {
    // Test Description: a wrong amount is explained, nothing is saved and the form keeps its values.
    test(`the amount ${amount} is refused`, { tag: '@regression' }, async ({ page, api }) => {
        await seedAccounts(api);
        const transactions = new TransactionsPage(page);
        await transactions.open();

        await transactions.add({ amount, account: 'Bank', note: 'Snack' });

        await expect(transactions.selectors.error).toContainText(why);
        await expect(transactions.selectors.noteInput).toHaveValue('Snack');
        expect(await api.list('transactions')).toEqual([]);
    });
}

// Test Description: an expense dated last month is saved as typed and listed under that month.
test('an expense can be backdated', { tag: '@regression' }, async ({ page, api }) => {
    await seedAccounts(api);
    const transactions = new TransactionsPage(page);
    await transactions.open();

    await transactions.add({ amount: '750', account: 'Bank', category: 'travel', date: '2026-05-20', note: 'Cab' });
    await expect(transactions.selectors.noteInput).toHaveValue('');
    await expect(transactions.selectors.rows).toHaveCount(0);
    await transactions.chooseMonth('2026-05');

    await transactions.verifyAmount('Cab', '-₹750.00');
    expect(await api.list('transactions')).toMatchObject([
        { date: '2026-05-20', category: 'travel', kind: 'expense', amount: 75_000 },
    ]);
});

// Test Description: the month filter shows only that month's transactions.
test('transactions are listed by month', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const transactions = new TransactionsPage(page);
    await transactions.open();
    await expect(transactions.selectors.rows).toHaveCount(3);

    await transactions.chooseMonth('2026-05');
    await expect(transactions.selectors.rows).toHaveCount(1);

    await transactions.chooseMonth('2026-03');
    await expect(transactions.selectors.empty).toBeVisible();
    await expect(transactions.selectors.rows).toHaveCount(0);
});

// Test Description: an account with payments is kept; an unused one goes and the message clears.
test('an account in use is kept', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    await api.add('accounts', { name: 'Spare', type: 'card', opening: 0 });
    const accounts = new AccountsPage(page);
    await accounts.open();

    await accounts.deleteAccount('Bank');
    await expect(accounts.selectors.error).toHaveText('This account has payments. Remove them first.');
    await accounts.verifyBalance('Bank', '₹77,700.00');

    await accounts.deleteAccount('Spare');
    await expect(accounts.selectors.row('Spare')).toBeHidden();
    await expect(accounts.selectors.error).toBeHidden();
});

// Test Description: the overview totals the month and year and follows the month picker.
test('the overview adds up the month', { tag: '@smoke' }, async ({ page, api }) => {
    await api.loadSample();
    const money = new MoneyPage(page);
    await money.open();

    await money.verifyTotals({
        received: '₹60,000.00',
        spent: '₹2,750.00',
        leftOver: '₹57,250.00',
        stillToPay: '₹16,199.00',
    });
    await expect(money.selectors.categories).toHaveText(['Groceries₹2,300.00', 'Food₹450.00']);
    await expect(money.selectors.yearRow('2026-06')).toContainText('₹57,250.00');
    await expect(money.selectors.recurringCost).toContainText(
        'Recurring payments come to ₹1,36,199.00 in 2026, ₹11,349.92 a month on average.',
    );

    await money.chooseMonth('2026-07');
    await money.verifyTotals({ received: '₹0.00', spent: '₹0.00', leftOver: '₹0.00', stillToPay: '₹15,000.00' });
    await expect(money.selectors.noSpending).toHaveText('Nothing spent in this month.');
});

// Test Description: Mark paid settles the item, and the month and year follow without a reload.
test('a due payment can be marked paid', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const money = new MoneyPage(page);
    await money.open();
    await expect(money.selectors.yearSpent('2026-06')).toHaveText('₹2,750.00');

    await money.pay('Rent');

    await expect(money.selectors.due('Rent')).toContainText('Paid');
    await expect(money.selectors.spent).toContainText('₹17,750.00');
    await expect(money.selectors.stillToPay).toContainText('₹1,199.00');
    await expect(money.selectors.yearSpent('2026-06')).toHaveText('₹17,750.00');
});

// Test Description: a payment due on the 31st shows on the last day of February.
test('a month-end payment shows in a short month', { tag: '@regression' }, async ({ page, api }) => {
    const accountId = await seedAccounts(api);
    const payment = { name: 'Fees', kind: 'expense', amount: 50_000, accountId, category: 'education' };
    await api.add('recurring', { ...payment, every: 'monthly', start: '2026-01-31' });
    const money = new MoneyPage(page);
    await money.open();

    await money.chooseMonth('2026-02');

    await expect(money.selectors.due('Fees')).toContainText('2026-02-28');
    await expect(money.selectors.stillToPay).toContainText('₹500.00');
});

// Test Description: deleting the recorded payment makes the due item unpaid again.
test('a payment marked by mistake can be undone', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const money = new MoneyPage(page);
    const transactions = new TransactionsPage(page);
    await money.open();
    await money.pay('Rent');
    await expect(money.selectors.due('Rent')).toContainText('Paid');

    await transactions.open();
    await transactions.deleteTransaction('Rent');
    await expect(transactions.selectors.row('Rent')).toHaveCount(0);
    await money.open();

    await expect(money.selectors.markPaid('Rent')).toBeVisible();
    await expect(money.selectors.stillToPay).toContainText('₹16,199.00');
});

// Test Description: marking expected income paid adds to what was received.
test('expected income can be marked paid', { tag: '@regression' }, async ({ page, api }) => {
    const accountId = await seedAccounts(api);
    const stipend = { name: 'Stipend', kind: 'income', amount: 250_000, accountId, category: 'salary' };
    await api.add('recurring', { ...stipend, every: 'monthly', start: TODAY });
    const money = new MoneyPage(page);
    await money.open();

    await money.pay('Stipend');

    await money.verifyTotals({ received: '₹2,500.00', spent: '₹0.00', leftOver: '₹2,500.00', stillToPay: '₹0.00' });
    expect((await api.list('accounts'))[0].balance).toBe(350_000);
});

// Test Description: a recurring payment is added, stopped today and removed.
test('a recurring payment can be stopped and deleted', { tag: '@smoke' }, async ({ page, api }) => {
    await seedAccounts(api);
    const recurring = new RecurringPage(page);
    await recurring.open();

    await recurring.add({ name: 'Cloud storage', amount: '130', account: 'Bank', every: 'weekly' });
    await recurring.verifySchedule('Cloud storage', `Weekly from ${TODAY}`);

    await recurring.stop('Cloud storage');
    await recurring.verifySchedule('Cloud storage', `until ${TODAY}`);
    await expect(recurring.selectors.stopButton('Cloud storage')).toBeHidden();
    expect((await api.list('recurring'))[0].end).toBe(TODAY);

    await recurring.deletePayment('Cloud storage');
    await expect(recurring.selectors.empty).toHaveText('No recurring payments yet.');
});

// Test Description: income with a first and last date is saved as typed and has no Stop button.
test('a recurring income can run between two dates', { tag: '@regression' }, async ({ page, api }) => {
    await seedAccounts(api);
    const recurring = new RecurringPage(page);
    await recurring.open();

    await recurring.add({
        name: 'Tuition',
        amount: '4000',
        account: 'Bank',
        kind: 'income',
        category: 'education',
        start: '2026-07-01',
        end: '2026-09-01',
    });

    await recurring.verifySchedule('Tuition', 'Monthly from 2026-07-01 until 2026-09-01');
    await expect(recurring.selectors.stopButton('Tuition')).toBeHidden();
    expect(await api.list('recurring')).toMatchObject([
        { kind: 'income', category: 'education', amount: 400_000, start: '2026-07-01', end: '2026-09-01' },
    ]);
});

// Test Description: a last date before the first is explained and nothing is saved.
test('a payment ending before it starts is refused', { tag: '@regression' }, async ({ page, api }) => {
    await seedAccounts(api);
    const recurring = new RecurringPage(page);
    await recurring.open();

    await recurring.add({ name: 'Lease', amount: '900', account: 'Bank', start: '2026-07-01', end: '2026-06-01' });

    await expect(recurring.selectors.error).toHaveText('end: is before the start');
    expect(await api.list('recurring')).toEqual([]);
});

// Test Description: there is nothing to stop before a payment's first date.
test('offers no Stop for a payment that has not started', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const recurring = new RecurringPage(page);
    await recurring.open();

    await expect(recurring.selectors.stopButton('Rent')).toBeVisible();
    await expect(recurring.selectors.stopButton('Music')).toBeHidden();
});

// Test Description: a second press while the first is saving records nothing more and shows no failure.
test('Mark paid pressed twice pays once', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const held = await holdRequest(page, 'POST', '**/api/transactions');
    const money = new MoneyPage(page);
    await money.open();

    await money.selectors.markPaid('Rent').dblclick();
    held.release();

    await expect(money.selectors.due('Rent')).toContainText('Paid');
    await expect(money.selectors.error).toBeHidden();
    expect(held.count).toBe(1);
});

// Test Description: typing a partial month in a text-box month input keeps the previous year without an error.
test('typing a partial month keeps the old year', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const money = new MoneyPage(page);
    await money.open();
    // eslint-disable-next-line playwright/no-skipped-test -- native month pickers do not expose partial typed text
    test.skip(await hasNativeMonthPicker(page), 'This browser renders a native month picker instead of a text box');

    await expect(money.selectors.yearRow('2026-06')).toBeVisible();
    await money.selectors.monthInput.clear();
    await money.selectors.monthInput.pressSequentially('2025-1');

    await expect(page.locator('[data-test="year"] h2')).toHaveText('Year 2026');
    await expect(money.selectors.error).toBeHidden();

    await money.selectors.monthInput.press('2');

    await expect(page.locator('[data-test="year"] h2')).toHaveText('Year 2025');
    await expect(money.selectors.error).toBeHidden();
});

// Test Description: leaving a half-typed month and blurring restores the previous month.
test('blurring a half-typed month restores the old month', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const money = new MoneyPage(page);
    await money.open();
    // eslint-disable-next-line playwright/no-skipped-test -- native month pickers do not expose partial typed text
    test.skip(await hasNativeMonthPicker(page), 'This browser renders a native month picker instead of a text box');

    await expect(money.selectors.yearRow('2026-06')).toBeVisible();
    await money.selectors.monthInput.clear();
    await money.selectors.monthInput.pressSequentially('2025-1');
    await money.selectors.monthInput.blur();

    await expect(money.selectors.monthInput).toHaveValue('2026-06');
    await expect(page.locator('[data-test="year"] h2')).toHaveText('Year 2026');
});
