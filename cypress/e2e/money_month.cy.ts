import accountsPage from '@support/pages/accountsPage/accountsPage';
import overviewPage from '@support/pages/overviewPage/overviewPage';
import recurringPage from '@support/pages/recurringPage/recurringPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';
import { TEST_TAG_SMOKE } from '@support/utils/tags';

describe('A month of budgeting', () => {
    const ENTRIES = [
        { kind: 'income', account: 'Bank', amount: '80,000', date: '2026-01-01', category: 'salary', note: 'Salary' },
        {
            kind: 'transfer',
            account: 'Bank',
            toAccount: 'Savings',
            amount: '20,000',
            date: '2026-01-02',
            category: 'other',
        },
        {
            kind: 'transfer',
            account: 'Bank',
            toAccount: 'Cash',
            amount: '5,000',
            date: '2026-01-03',
            category: 'other',
        },
        {
            kind: 'expense',
            account: 'Cash',
            amount: '1850.50',
            date: '2026-01-05',
            category: 'groceries',
            note: 'Vegetables',
        },
        { kind: 'expense', account: 'Card', amount: '3200', date: '2026-01-08', category: 'shopping', note: 'Shoes' },
        {
            kind: 'expense',
            account: 'Bank',
            amount: '1450.25',
            date: '2026-01-10',
            category: 'utilities',
            note: 'Electricity',
        },
        { kind: 'expense', account: 'Cash', amount: '349.5', date: '2026-01-12', category: 'food', note: 'Lunch' },
        { kind: 'expense', account: 'Card', amount: '999', date: '2025-12-28', category: 'shopping', note: 'Gift' },
    ] as const;

    /**
     * Test Description: Runs a month from empty accounts through income, transfers, purchases and bills,
     * verifying balances and totals, then undoes a purchase.
     */
    it('Carries spending, transfers and bills through every total', TEST_TAG_SMOKE, () => {
        // --- Step 1: Open the accounts ---
        accountsPage.open();
        accountsPage.add({ name: 'Bank', type: 'bank', opening: '25,000' });
        accountsPage.add({ name: 'Cash', opening: '1,000' });
        accountsPage.add({ name: 'Savings', type: 'savings' });
        accountsPage.add({ name: 'Card', type: 'card' });

        // --- Step 2: Record income, transfers and purchases ---
        transactionsPage.open();
        ENTRIES.forEach((entry) => transactionsPage.add(entry));

        // --- Step 3: Add two monthly bills ---
        recurringPage.open();
        recurringPage.add({ name: 'Rent', account: 'Bank', amount: '18000', category: 'rent', start: '2026-01-05' });
        recurringPage.add({
            name: 'Internet',
            account: 'Bank',
            amount: '999',
            category: 'utilities',
            start: '2026-01-20',
        });

        // --- Step 4: Transfers are not spending, and unpaid bills are still to pay ---
        overviewPage.open();
        overviewPage.verifyTotals({
            income: '₹80,000.00',
            expense: '₹6,850.25',
            net: '₹73,149.75',
            toPay: '₹18,999.00',
        });

        // --- Step 5: Pay the rent; the month and the year both follow ---
        overviewPage.markPaid('Rent');
        overviewPage.verifyTotals({ income: '₹80,000.00', expense: '₹24,850.25', net: '₹55,149.75', toPay: '₹999.00' });
        overviewPage.verifyYearRow('2026-01', ['₹80,000.00', '₹24,850.25', '₹55,149.75']);
        overviewPage.verifyDueList(['Rent 2026-01-05₹18,000.00Paid', 'Internet 2026-01-20₹999.00Mark paid']);
        overviewPage.verifyCategories([
            { name: 'rent', amount: '₹18,000.00', share: (100 * 18000) / 24850.25 },
            { name: 'shopping', amount: '₹3,200.00', share: (100 * 3200) / 24850.25 },
            { name: 'groceries', amount: '₹1,850.50', share: (100 * 1850.5) / 24850.25 },
            { name: 'utilities', amount: '₹1,450.25', share: (100 * 1450.25) / 24850.25 },
            { name: 'food', amount: '₹349.50', share: (100 * 349.5) / 24850.25 },
        ]);

        // --- Step 6: The payment is listed with the rest of January, newest first ---
        transactionsPage.open();
        transactionsPage.verifyRows([
            { name: 'Rent', detail: '2026-01-15 - Bank', amount: '-₹18,000.00' },
            { name: 'Lunch', detail: '2026-01-12 - Cash', amount: '-₹349.50' },
            { name: 'Electricity', detail: '2026-01-10 - Bank', amount: '-₹1,450.25' },
            { name: 'Shoes', detail: '2026-01-08 - Card', amount: '-₹3,200.00' },
            { name: 'Vegetables', detail: '2026-01-05 - Cash', amount: '-₹1,850.50' },
            { name: 'other', detail: '2026-01-03 - Bank to Cash', amount: '₹5,000.00' },
            { name: 'other', detail: '2026-01-02 - Bank to Savings', amount: '₹20,000.00' },
            { name: 'Salary', detail: '2026-01-01 - Bank', amount: '+₹80,000.00' },
        ]);

        // --- Step 7: Every balance follows ---
        accountsPage.open();
        accountsPage.verifyAccount('Bank', 'bank', '₹60,549.75');
        accountsPage.verifyAccount('Cash', 'cash', '₹3,800.00');
        accountsPage.verifyAccount('Savings', 'savings', '₹20,000.00');
        accountsPage.verifyAccount('Card', 'card', '-₹4,199.00');

        // --- Step 8: The year and December agree ---
        overviewPage.open();
        overviewPage.verifyRecurringCost('₹18,999.00', '₹2,27,988.00');
        overviewPage.showMonth('2025-12');
        overviewPage.verifyTotals({ income: '₹0.00', expense: '₹999.00', net: '-₹999.00', toPay: '₹0.00' });
        overviewPage.verifyYearRow('2025-12', ['₹0.00', '₹999.00', '-₹999.00']);

        // --- Step 9: Return the shoes; the card still has December on it and cannot be removed ---
        transactionsPage.open();
        transactionsPage.delete('Shoes');
        accountsPage.open();
        accountsPage.verifyAccount('Card', 'card', '-₹999.00');
        accountsPage.delete('Card');
        accountsPage.verifyError('This account has payments. Remove them first.');
        overviewPage.open();
        overviewPage.verifyTotals({ income: '₹80,000.00', expense: '₹21,650.25', net: '₹58,349.75', toPay: '₹999.00' });
    });
});
