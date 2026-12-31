import accountsPage from '@support/pages/accountsPage/accountsPage';
import appPage from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import recurringPage from '@support/pages/recurringPage/recurringPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';
import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { failRequest } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Accounts', () => {
    /**
     * Test Description: Displays seeded multi-account tiles and formatted balances on Money.
     */
    it('Shows multi-account tiles and balances on Money', TEST_TAG_SMOKE, () => {
        seedAccount('Bank', 100_000);
        seed('accounts', { name: 'Cash', type: 'cash', opening: 10_000 });

        appPage.visit('/money');
        accountsPage.checkAccounts({
            count: 2,
            accounts: [
                { name: 'Bank', balance: '₹1,000.00' },
                { name: 'Cash', balance: '₹100.00' },
            ],
        });
    });

    /**
     * Test Description: Creates custom from and to accounts with custom emoji icons through the transaction modal.
     */
    it('Creates custom from and to accounts with icons via transaction modal', TEST_TAG_REGRESSION, () => {
        appPage.visit('/money');
        transactionsPage.addTransaction({
            kind: 'transfer',
            amount: '500',
            newAccount: { name: 'Primary Bank', icon: '💳' },
            newToAccount: { name: 'Emergency Fund', icon: '🏦' },
            note: 'Initial reserve',
        });

        accountsPage.checkAccounts({
            count: 2,
            accounts: [
                { name: 'Primary Bank', icon: '💳', balance: '-₹500.00' },
                { name: 'Emergency Fund', icon: '🏦', balance: '₹500.00' },
            ],
        });
        transactionsPage.checkTransaction('Initial reserve', {
            amount: '₹500.00',
            date: TODAY,
            account: 'Primary Bank',
            toAccount: 'Emergency Fund',
        });
    });

    /**
     * Test Description: Auto-creates a default Bank account when adding a recurring bill while zero accounts exist.
     */
    it('Auto-creates a Bank account when adding a recurring bill with no accounts', TEST_TAG_REGRESSION, () => {
        appPage.visit('/money');
        recurringPage.addBill({}, { from: 'money', submit: false });
        modalPage.checkBillForm({ hasAccountPicker: false });
        modalPage.configureBill({ title: 'Water', amount: '400', every: 'monthly', category: 'utilities' });
        modalPage.submit();

        accountsPage.checkAccounts({ count: 1, accounts: [{ name: 'Bank', balance: '₹0.00' }] });
    });

    /**
     * Test Description: Adds one account of each kind, one of them overdrawn, then deletes the one that nothing uses.
     */
    it('Adds and deletes accounts', TEST_TAG_SMOKE, () => {
        appPage.visit('/money/accounts');
        accountsPage.checkAccountList({ count: 0, text: 'Add an account to start recording money.' });

        accountsPage.addAccount({ name: 'Purse', type: 'cash' });
        accountsPage.addAccount({ name: 'Salary account', opening: '1250.50' });
        accountsPage.addAccount({ name: 'Credit card', type: 'card', opening: '-300' });
        accountsPage.addAccount({ name: 'Rainy day', type: 'savings', opening: '5,000' });
        const kept = [
            { name: 'Purse', type: 'Cash', balance: '₹0.00' },
            { name: 'Salary account', type: 'Bank', balance: '₹1,250.50' },
            { name: 'Credit card', type: 'Card', balance: '-₹300.00' },
        ];
        accountsPage.checkAccountList({
            count: 4,
            total: '₹5,950.50',
            accounts: [...kept, { name: 'Rainy day', type: 'Savings', balance: '₹5,000.00' }],
        });

        accountsPage.deleteAccount('Rainy day');
        accountsPage.checkAccountList({ count: 3, total: '₹950.50', accounts: kept });
        cy.reload();
        accountsPage.checkAccountList({ count: 3, total: '₹950.50', accounts: kept });
    });

    /**
     * Test Description: Cancels one change, then gives an account another name and opening balance.
     */
    it('Renames an account and corrects its opening balance', TEST_TAG_REGRESSION, () => {
        seedAccount('Wallet', 10_000);

        appPage.visit('/money/accounts');
        const opensWith = { type: 'bank', opening: '100.00' } as const;
        accountsPage.editAccount('Wallet', { name: 'Wrong' }, { opensWith, isCancelled: true });
        accountsPage.checkAccountList({ count: 1, accounts: [{ name: 'Wallet', type: 'Bank', balance: '₹100.00' }] });

        accountsPage.editAccount('Wallet', { name: 'Cash box', type: 'cash', opening: '250.50' });
        accountsPage.checkAccountList({ count: 1, accounts: [{ name: 'Cash box', type: 'Cash', balance: '₹250.50' }] });
    });

    const usedBy = [
        {
            use: 'a purchase',
            list: 'transactions',
            fields: { date: TODAY, kind: 'expense', note: '' },
            isTarget: false,
        },
        {
            use: 'a transfer into it',
            list: 'transactions',
            fields: { date: TODAY, kind: 'transfer', note: '' },
            isTarget: true,
        },
        {
            use: 'a recurring payment',
            list: 'recurring',
            fields: { name: 'Fee', kind: 'expense', every: 'monthly', start: TODAY },
            isTarget: false,
        },
    ];

    usedBy.forEach(({ use, list, fields, isTarget }) => {
        /**
         * Test Description: Tries to delete an account that something still uses and verifies that it stays.
         */
        it(`Keeps an account used by ${use}`, TEST_TAG_REGRESSION, () => {
            seedAccount('Kept').then(({ id: kept }) => {
                seedAccount('Other').then(({ id: other }) => {
                    const accounts = isTarget ? { accountId: other, toAccountId: kept } : { accountId: kept };
                    seed(list, { ...fields, ...accounts, amount: 1_000, category: 'other' });
                });
            });

            appPage.visit('/money/accounts');
            accountsPage.deleteAccount('Kept', { isDeleted: false });

            appPage.checkPage({ error: 'This account has payments. Remove them first.' });
            accountsPage.checkAccountList({ count: 2, accounts: [{ name: 'Kept' }, { name: 'Other' }] });
        });
    });

    /**
     * Test Description: Enters an opening balance that is not an amount and verifies the reason.
     */
    it('Refuses an opening balance that is not an amount', TEST_TAG_REGRESSION, () => {
        appPage.visit('/money/accounts');
        accountsPage.addAccount({ name: 'Purse', opening: 'none' }, { isSaved: false });

        appPage.checkPage({ error: 'Enter an amount such as 250 or 250.50' });
        accountsPage.checkAccountForm({ name: 'Purse', opening: 'none' });
        accountsPage.checkAccountList({ count: 0, text: 'Add an account to start recording money.' });
    });

    /**
     * Test Description: Fails the load of the accounts and verifies that the page offers to try again.
     */
    it('Does not call the list empty when it cannot be loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/accounts', 'Could not load the accounts');

        appPage.visit('/money/accounts');
        appPage.checkPage({ error: 'Could not load the accounts' });
        accountsPage.checkAccountList({ count: 0, text: 'This could not be loaded.' });
    });

    /**
     * Test Description: Refuses a delete far down a long list on a phone, and shows the reason on the screen.
     */
    it('Brings the reason of a refusal into view', TEST_TAG_REGRESSION, () => {
        Array.from({ length: 20 }, (_, index) => seedAccount(`Account ${index + 1}`));
        seedAccount('Used').then(({ id: accountId }) => {
            seed('transactions', { date: TODAY, kind: 'expense', amount: 100, category: 'food', note: '', accountId });
        });
        cy.viewport(375, 800);

        appPage.visit('/money/accounts');
        accountsPage.deleteAccount('Used', { isDeleted: false });

        appPage.checkPage({ error: 'This account has payments. Remove them first.', isErrorInView: true });
    });
});
