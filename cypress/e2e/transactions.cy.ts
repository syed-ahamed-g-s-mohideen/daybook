import appPage from '@support/pages/appPage/appPage';
import accountsPage from '@support/pages/accountsPage/accountsPage';
import modalPage from '@support/pages/modalPage/modalPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';
import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Transactions', () => {
    /**
     * Test Description: Records income, expense, and transfer transactions, rejects same-account transfers, edits a transfer into an expense with blank note fallback, and deletes it.
     */
    it('Records income, expense, and transfer, edits transfer to expense, and deletes', TEST_TAG_SMOKE, () => {
        seedAccount('Bank', 100_000);
        seed('accounts', { name: 'Cash', type: 'cash', opening: 10_000 });

        appPage.visit('/money');
        transactionsPage.checkLedger({ month: 'January 2026', count: 0, text: 'No entries for January 2026.' });

        transactionsPage.addTransaction(
            { kind: 'income', amount: '5000', account: 'Bank', category: 'salary', note: 'Monthly Salary' },
            { submit: { heading: 'New Transaction' } },
        );

        transactionsPage.addTransaction(
            { kind: 'expense', amount: '350.50', account: 'Cash', category: 'groceries', note: 'Supermarket' },
            { submit: false },
        );
        modalPage.pickCalendarToday('date');
        modalPage.checkTransactionForm({ date: TODAY });
        modalPage.submit();

        transactionsPage.addTransaction(
            { kind: 'transfer', amount: '200', account: 'Bank', toAccount: 'Bank' },
            { submit: { error: 'Choose a different To Account for a transfer.' } },
        );

        modalPage.configureTransaction({ toAccount: 'Cash', note: 'ATM withdrawal' });
        modalPage.pickCalendarToday('date');
        modalPage.checkTransactionForm({ date: TODAY });
        modalPage.submit();

        transactionsPage.checkLedger({ count: 3, summary: ['+₹5,000.00', '-₹350.50', '+₹4,649.50'] });
        transactionsPage.checkTransaction('Monthly Salary', {
            amount: '+₹5,000.00',
            date: TODAY,
            account: 'Bank',
            category: 'Salary',
        });
        transactionsPage.checkTransaction('Supermarket', { amount: '-₹350.50', date: TODAY, account: 'Cash' });
        transactionsPage.checkTransaction('ATM withdrawal', {
            amount: '₹200.00',
            date: TODAY,
            account: 'Bank',
            toAccount: 'Cash',
        });

        transactionsPage.editTransaction('ATM withdrawal', {
            kind: 'expense',
            amount: '125',
            category: 'food',
            note: '',
        });
        transactionsPage.checkTransaction('Food', { amount: '-₹125.00', date: TODAY, account: 'Bank' });

        transactionsPage.deleteTransaction('Food');
        transactionsPage.checkLedger({ count: 2 });
        accountsPage.checkAccounts({
            count: 2,
            accounts: [
                { name: 'Bank', balance: '₹6,000.00' },
                { name: 'Cash', balance: '-₹250.50' },
            ],
        });
    });

    /**
     * Test Description: Supports creating a transaction with a custom category and icon, clicking the heading to dismiss open dropdowns.
     */
    it('Supports custom categories and icons in transactions', TEST_TAG_REGRESSION, () => {
        appPage.visit('/money');
        transactionsPage.addTransaction(
            {
                kind: 'transfer',
                amount: '500',
                newAccount: { name: 'Primary Bank', icon: '💳' },
                newToAccount: { name: 'Emergency Fund', icon: '🏦' },
                newCategory: { name: 'Pets', icon: '🐾' },
                note: 'Transfer to fund',
            },
            { submit: false },
        );
        // a click on the heading of the dialog closes an open list
        modalPage.configurePicker('category', { isOpen: true });
        modalPage.configurePicker('category', { isOpen: false });
        modalPage.submit();

        transactionsPage.checkTransaction('Transfer to fund', {
            amount: '₹500.00',
            date: TODAY,
            account: 'Primary Bank',
            toAccount: 'Emergency Fund',
            category: '🐾 Pets',
        });
        accountsPage.checkAccounts({
            count: 2,
            accounts: [
                { name: 'Primary Bank', icon: '💳', balance: '-₹500.00' },
                { name: 'Emergency Fund', icon: '🏦', balance: '₹500.00' },
            ],
        });
    });

    /**
     * Test Description: Changes the amount and the target of a transfer, and closes an open list by clicking elsewhere in the form.
     */
    it('Edits a transfer', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000).then(({ id: accountId }) => {
            seedAccount('Wallet').then(({ id: toAccountId }) => {
                seedAccount('Safe');
                seed('transactions', {
                    date: TODAY,
                    kind: 'transfer',
                    amount: 5_000,
                    accountId,
                    toAccountId,
                    category: 'other',
                    note: 'Cash',
                });
            });
        });

        appPage.visit('/money');
        transactionsPage.openEntry('Cash');
        modalPage.checkTransactionForm({
            kind: 'transfer',
            amount: '50.00',
            account: 'Bank',
            toAccount: 'Wallet',
            date: TODAY,
            note: 'Cash',
        });
        modalPage.configurePicker('toAccount', { isOpen: true });
        modalPage.checkPicker('toAccount', { isOpen: true });
        modalPage.configurePicker('toAccount', { isOpen: false, choice: 'Wallet' });

        modalPage.configureTransaction({ amount: '75', toAccount: 'Safe' });
        modalPage.submit();

        transactionsPage.checkLedger({ count: 1 });
        transactionsPage.checkTransaction('Cash', {
            amount: '₹75.00',
            date: TODAY,
            account: 'Bank',
            toAccount: 'Safe',
        });
        accountsPage.checkAccounts({
            count: 3,
            accounts: [
                { name: 'Bank', balance: '₹925.00' },
                { name: 'Wallet', balance: '₹0.00' },
                { name: 'Safe', balance: '₹75.00' },
            ],
        });
    });

    /**
     * Test Description: Shows a category that was made on another device, which has no icon on this one.
     */
    it('Shows a label icon for a category without one', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000).then(({ id: accountId }) => {
            seed('transactions', {
                date: TODAY,
                kind: 'expense',
                amount: 5_000,
                accountId,
                category: 'pottery',
                note: '',
            });
        });
        appPage.visit('/money');

        transactionsPage.checkLedger({ count: 1 });
        transactionsPage.checkTransaction('Pottery', { amount: '-₹50.00', category: '🏷️ Pottery' });
    });

    /**
     * Test Description: Restores account balance when an expense transaction is deleted.
     */
    it('Restores account balance when a transaction is deleted', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000);
        appPage.visit('/money');
        transactionsPage.addTransaction({
            kind: 'expense',
            amount: '250',
            account: 'Bank',
            category: 'food',
            note: 'Dinner',
        });

        accountsPage.checkAccounts({ accounts: [{ name: 'Bank', balance: '₹750.00' }] });
        transactionsPage.deleteTransaction('Dinner');
        transactionsPage.checkLedger({ count: 0 });
        accountsPage.checkAccounts({ accounts: [{ name: 'Bank', balance: '₹1,000.00' }] });
    });
});
