import accountsPage from '@support/pages/accountsPage/accountsPage';
import modalPage from '@support/pages/modalPage/modalPage';
import recurringPage from '@support/pages/recurringPage/recurringPage';
import { seed, seedAccount } from '@support/utils/api';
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
});
