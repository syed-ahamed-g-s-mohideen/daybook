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
        transactionsPage.verifyLedger({ month: 'January 2026' });
        transactionsPage.verifyLedger({ text: 'No entries for January 2026.' });

        cy.then(() => {
            transactionsPage.openModal('tx');
            modalPage.verifyOpen('New Transaction');
            modalPage.fillTransaction({
                kind: 'income',
                amount: '5000',
                account: bankId,
                category: 'salary',
                note: 'Monthly Salary',
            });
            modalPage.submit();

            transactionsPage.openModal('tx');
            modalPage.fillTransaction({
                kind: 'expense',
                amount: '350.50',
                account: cashId,
                category: 'groceries',
                note: 'Supermarket',
            });
            modalPage.pickCalendarToday('date');
            modalPage.submit();

            transactionsPage.openModal('tx');
            modalPage.fillTransaction({
                kind: 'transfer',
                amount: '200',
                account: bankId,
                toAccount: bankId,
            });
            modalPage.submit();
            modalPage.verifyError('Choose a different To Account for a transfer.');

            modalPage.fillTransaction({ toAccount: cashId, note: 'ATM withdrawal' });
            modalPage.pickCalendarToday('date');
            modalPage.submit();
        });

        transactionsPage.verifyLedger({ count: 3 });
        transactionsPage.verifyLedger({ summary: '+₹5,000.00' });
        transactionsPage.verifyLedger({ summary: '-₹350.50' });
        transactionsPage.verifyLedger({ summary: '+₹4,649.50' });

        cy.request('/api/transactions').then(({ body }) => {
            const transfer = body.find((t: { kind: string }) => t.kind === 'transfer');
            transactionsPage.edit(transfer.id);
            modalPage.verifyOpen('Edit Transaction');
            modalPage.fillTransaction({ kind: 'expense', amount: '125', category: 'food', note: '' });
            modalPage.submit();
            transactionsPage.verifyLedger({ text: 'Food' });

            transactionsPage.delete(transfer.id);
            transactionsPage.verifyLedger({ count: 2 });
        });
    });

    /**
     * Test Description: Supports creating a transaction with a custom category and icon, clicking the heading to dismiss open dropdowns.
     */
    it('Supports custom categories and icons in transactions', TEST_TAG_REGRESSION, () => {
        transactionsPage.open();
        transactionsPage.openModal('tx');
        modalPage.fillTransaction({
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
        modalPage.submit();

        transactionsPage.verifyLedger({ text: 'Pets' });
        accountsPage.verifyAccounts({ text: 'Primary Bank' });
        accountsPage.verifyAccounts({ text: 'Emergency Fund' });
    });

    /**
     * Test Description: Restores account balance when an expense transaction is deleted.
     */
    it('Restores account balance when a transaction is deleted', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000).then(({ id }) => {
            transactionsPage.open();
            transactionsPage.openModal('tx');
            modalPage.fillTransaction({
                kind: 'expense',
                amount: '250',
                account: id,
                category: 'food',
                note: 'Dinner',
            });
            modalPage.submit();
        });

        accountsPage.verifyAccounts({ text: '₹750.00' });
        cy.request('/api/transactions').then(({ body }) => {
            const dinner = body.find((t: { note: string }) => t.note === 'Dinner');
            transactionsPage.delete(dinner.id);
        });
        transactionsPage.verifyLedger({ count: 0 });
        accountsPage.verifyAccounts({ text: '₹1,000.00' });
    });
});
