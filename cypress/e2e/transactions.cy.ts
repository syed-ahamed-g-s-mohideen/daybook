import accountsPage from '@support/pages/accountsPage/accountsPage';
import modalPage from '@support/pages/modalPage/modalPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';
import { seed, seedAccount } from '@support/utils/api';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Transactions', () => {
    /**
     * Test Description: Records income, expense, and transfer transactions, rejects same-account transfers, edits a transfer into an expense with blank note fallback, and deletes it.
     */
    it('Records income, expense, and transfer, edits transfer to expense, and deletes', TEST_TAG_SMOKE, () => {
        let bankId = '';
        let cashId = '';
        seedAccount('Bank', 100_000).then(({ id }) => {
            bankId = id;
            seed('accounts', { name: 'Cash', type: 'cash', opening: 10_000 }).then(({ id: cId }) => {
                cashId = cId;
            });
        });

        transactionsPage.open();
        transactionsPage.verifyMonthLabel('January 2026');
        transactionsPage.verifyLedgerText('No entries for January 2026.');

        cy.then(() => {
            transactionsPage.openNewTxModal();
            modalPage.verifyOpen('New Transaction');
            transactionsPage.fillForm({
                kind: 'income',
                amount: '5000',
                account: bankId,
                category: 'salary',
                note: 'Monthly Salary',
            });
            transactionsPage.submit();

            transactionsPage.openNewTxModal();
            transactionsPage.fillForm({
                kind: 'expense',
                amount: '350.50',
                account: cashId,
                category: 'groceries',
                note: 'Supermarket',
            });
            modalPage.pickCalendarToday('date');
            transactionsPage.submit();

            transactionsPage.openNewTxModal();
            transactionsPage.fillForm({
                kind: 'transfer',
                amount: '200',
                account: bankId,
                toAccount: bankId,
            });
            transactionsPage.submit();
            modalPage.verifyError('Choose a different To Account for a transfer.');

            transactionsPage.fillForm({ toAccount: cashId, note: 'ATM withdrawal' });
            modalPage.pickCalendarToday('date');
            transactionsPage.submit();
        });

        transactionsPage.verifyLedgerCount(3);
        transactionsPage.verifySummaryText('+₹5,000.00');
        transactionsPage.verifySummaryText('-₹350.50');
        transactionsPage.verifySummaryText('+₹4,649.50');

        cy.request('/api/transactions').then(({ body }) => {
            const transfer = body.find((t: { kind: string }) => t.kind === 'transfer');
            transactionsPage.editTx(transfer.id);
            modalPage.verifyOpen('Edit Transaction');
            transactionsPage.fillForm({ kind: 'expense', amount: '125', category: 'food', note: '' });
            transactionsPage.submit();
            transactionsPage.verifyLedgerText('Food');

            transactionsPage.deleteTx(transfer.id);
            transactionsPage.verifyLedgerCount(2);
        });
    });

    /**
     * Test Description: Supports creating a transaction with a custom category and icon, clicking the heading to dismiss open dropdowns.
     */
    it('Supports custom categories and icons in transactions', TEST_TAG_REGRESSION, () => {
        transactionsPage.open();
        transactionsPage.openNewTxModal();
        transactionsPage.fillForm({
            kind: 'transfer',
            amount: '500',
            customAccountName: 'Primary Bank',
            customAccountIcon: '💳',
            customToAccountName: 'Emergency Fund',
            customToAccountIcon: '🏦',
            category: '__custom__',
            customCategoryName: 'Pets',
            customCategoryIcon: '🐾',
            note: 'Transfer to fund',
        });
        modalPage.clickPanelHeading();
        transactionsPage.submit();

        transactionsPage.verifyLedgerText('Pets');
        accountsPage.verifyGridText('Primary Bank');
        accountsPage.verifyGridText('Emergency Fund');
    });

    /**
     * Test Description: Restores account balance when an expense transaction is deleted.
     */
    it('Restores account balance when a transaction is deleted', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000).then(({ id }) => {
            transactionsPage.open();
            transactionsPage.openNewTxModal();
            transactionsPage.fillForm({
                kind: 'expense',
                amount: '250',
                account: id,
                category: 'food',
                note: 'Dinner',
            });
            transactionsPage.submit();
        });

        accountsPage.verifyGridText('₹750.00');
        cy.request('/api/transactions').then(({ body }) => {
            const dinner = body.find((t: { note: string }) => t.note === 'Dinner');
            transactionsPage.deleteTx(dinner.id);
        });
        transactionsPage.verifyLedgerCount(0);
        accountsPage.verifyGridText('₹1,000.00');
    });
});
