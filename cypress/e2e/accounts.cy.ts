import accountsPage from '@support/pages/accountsPage/accountsPage';
import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { failRequest } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Accounts', () => {
    /**
     * Test Description: Adds one account of each kind, including an overdrawn one, then deletes an unused one.
     */
    it('Adds and deletes accounts', TEST_TAG_SMOKE, () => {
        accountsPage.open();
        accountsPage.verifyNoAccounts();

        // --- Step 1: Add an account of each type ---
        accountsPage.add({ name: 'Purse' });
        accountsPage.add({ name: 'Salary account', type: 'bank', opening: '1250.50' });
        accountsPage.add({ name: 'Credit card', type: 'card', opening: '-300' });
        accountsPage.add({ name: 'Rainy day', type: 'savings', opening: '5,000' });
        accountsPage.verifyCount(4);
        accountsPage.verifyAccount('Purse', 'Cash', '₹0.00');
        accountsPage.verifyAccount('Salary account', 'Bank', '₹1,250.50');
        accountsPage.verifyAccount('Credit card', 'Card', '-₹300.00');
        accountsPage.verifyAccount('Rainy day', 'Savings', '₹5,000.00');

        // --- Step 2: Delete an account nothing uses ---
        accountsPage.delete('Purse');
        accountsPage.verifyCount(3);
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

            accountsPage.open();
            accountsPage.delete('Kept');
            accountsPage.verifyError('This account has payments. Remove them first.');
            accountsPage.verifyCount(2);
        });
    });

    /**
     * Test Description: Enters an opening balance that is not an amount and verifies the reason.
     */
    it('Refuses an opening balance that is not an amount', TEST_TAG_REGRESSION, () => {
        accountsPage.open();
        accountsPage.fillForm({ name: 'Purse', opening: 'none' });
        accountsPage.submit();
        accountsPage.verifyError('Enter an amount such as 250 or 250.50');
        accountsPage.verifyNoAccounts();
    });

    /**
     * Test Description: Edits an account, cancels once, then updates its name and opening balance.
     */
    it('Edits an account name and opening balance', TEST_TAG_REGRESSION, () => {
        seedAccount('Wallet', 10_000);

        accountsPage.open();
        accountsPage.edit('Wallet');
        accountsPage.cancel();
        accountsPage.verifyAccount('Wallet', 'Bank', '₹100.00');

        accountsPage.edit('Wallet');
        accountsPage.setName('Cash box');
        accountsPage.setOpening('250.50');
        accountsPage.submit();
        accountsPage.verifyAccount('Cash box', 'Bank', '₹250.50');
    });

    /**
     * Test Description: Deletes the first, last and only account and verifies where keyboard focus moves each time.
     */
    it('Moves keyboard focus after deleting accounts', TEST_TAG_REGRESSION, () => {
        seedAccount('One');
        seedAccount('Two');
        seedAccount('Three');

        accountsPage.open();
        accountsPage.delete('One');
        accountsPage.verifyDeleteFocused('Two');

        accountsPage.delete('Three');
        accountsPage.verifyDeleteFocused('Two');

        accountsPage.delete('Two');
        accountsPage.verifyNoAccounts();
        accountsPage.verifyTitleFocused();
    });

    /**
     * Test Description: Fails the load of the page and verifies the message.
     */
    it('Says why the accounts cannot be loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/accounts', 'Could not load the accounts');

        accountsPage.open();
        accountsPage.verifyError('Could not load the accounts');
    });
});
