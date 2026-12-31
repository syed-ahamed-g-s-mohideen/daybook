import accountsPage from '@support/pages/accountsPage/accountsPage';
import appPage from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import recurringPage from '@support/pages/recurringPage/recurringPage';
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

        accountsPage.open();
        accountsPage.verifyAccounts({ count: 2, text: ['Bank', '₹1,000.00', 'Cash', '₹100.00'] });
    });

    /**
     * Test Description: Creates custom from and to accounts with custom emoji icons through the transaction modal.
     */
    it('Creates custom from and to accounts with icons via transaction modal', TEST_TAG_REGRESSION, () => {
        accountsPage.open();
        accountsPage.openNewTxModal();
        modalPage.fillTransaction({
            kind: 'transfer',
            amount: '500',
            customAccountName: 'Primary Bank',
            customAccountIcon: '💳',
            customToAccountName: 'Emergency Fund',
            customToAccountIcon: '🏦',
            note: 'Initial reserve',
        });
        modalPage.submit();

        accountsPage.verifyAccounts({ count: 2, text: ['Primary Bank', 'Emergency Fund'] });
    });

    /**
     * Test Description: Auto-creates a default Bank account when adding a recurring bill while zero accounts exist.
     */
    it('Auto-creates a Bank account when adding a recurring bill with no accounts', TEST_TAG_REGRESSION, () => {
        accountsPage.open();
        recurringPage.openModal('money');
        modalPage.verifyBillAccountSelector(false);
        modalPage.fillBill({ title: 'Water', amount: '400', every: 'monthly', category: 'utilities' });
        modalPage.submit();

        accountsPage.verifyAccounts({ count: 1, text: 'Bank' });
    });

    /**
     * Test Description: Adds one account of each kind, one of them overdrawn, then deletes the one that nothing uses.
     */
    it('Adds and deletes accounts', TEST_TAG_SMOKE, () => {
        accountsPage.openList();
        accountsPage.verifyListText('Add an account to start recording money.');

        accountsPage.add({ name: 'Purse', type: 'Cash' });
        accountsPage.add({ name: 'Salary account', opening: '1250.50' });
        accountsPage.add({ name: 'Credit card', type: 'Card', opening: '-300' });
        accountsPage.add({ name: 'Rainy day', type: 'Savings', opening: '5,000' });
        accountsPage.verifyList({ count: 4, total: '₹5,950.50' });
        accountsPage.verifyListed('Purse', 'Cash', '₹0.00');
        accountsPage.verifyListed('Salary account', 'Bank', '₹1,250.50');
        accountsPage.verifyListed('Credit card', 'Card', '-₹300.00');
        accountsPage.verifyListed('Rainy day', 'Savings', '₹5,000.00');

        accountsPage.press('Delete', 'Rainy day');
        accountsPage.verifyList({ count: 3, total: '₹950.50' });
    });

    /**
     * Test Description: Cancels one change, then gives an account another name and opening balance.
     */
    it('Renames an account and corrects its opening balance', TEST_TAG_REGRESSION, () => {
        seedAccount('Wallet', 10_000);

        accountsPage.openList();
        accountsPage.press('Edit', 'Wallet');
        accountsPage.verifyFormHasFocus('Wallet');
        accountsPage.fill({ name: 'Wrong' });
        accountsPage.cancel();
        accountsPage.verifyListed('Wallet', 'Bank', '₹100.00');

        accountsPage.press('Edit', 'Wallet');
        accountsPage.fill({ name: 'Cash box', type: 'Cash', opening: '250.50' });
        accountsPage.save();
        accountsPage.verifyListed('Cash box', 'Cash', '₹250.50');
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

            accountsPage.openList();
            accountsPage.press('Delete', 'Kept');

            appPage.verifyError('This account has payments. Remove them first.');
            accountsPage.verifyListText('Kept');
        });
    });

    /**
     * Test Description: Enters an opening balance that is not an amount and verifies the reason.
     */
    it('Refuses an opening balance that is not an amount', TEST_TAG_REGRESSION, () => {
        accountsPage.openList();
        accountsPage.fill({ name: 'Purse', opening: 'none' });
        accountsPage.save();

        appPage.verifyError('Enter an amount such as 250 or 250.50');
        accountsPage.verifyListText('Add an account to start recording money.');
    });

    /**
     * Test Description: Fails the load of the accounts and verifies that the page offers to try again.
     */
    it('Does not call the list empty when it cannot be loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/accounts', 'Could not load the accounts');

        accountsPage.openList();
        appPage.verifyError('Could not load the accounts');
        accountsPage.verifyListText('This could not be loaded.');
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

        accountsPage.openList();
        accountsPage.press('Delete', 'Used');

        appPage.verifyError('This account has payments. Remove them first.');
        appPage.verifyErrorInView();
    });
});
