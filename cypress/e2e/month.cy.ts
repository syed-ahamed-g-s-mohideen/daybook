import appPage from '@support/pages/appPage/appPage';
import monthPage from '@support/pages/monthPage/monthPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';
import { seed, seedAccount } from '@support/utils/api';
import { failRequest } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Month', () => {
    const NOTHING = { income: '₹0.00', expense: '₹0.00', net: '₹0.00', 'to-pay': '₹0.00' };

    /**
     * Adds an account and recurring payments paid from it.
     * @param payments - Name, amount in hundredths, how often and when.
     */
    const seedRecurring = (...payments: object[]) => {
        seedAccount('Bank').then(({ id: accountId }) => {
            payments.forEach((payment) => {
                seed('recurring', { kind: 'expense', category: 'other', every: 'monthly', ...payment, accountId });
            });
        });
    };
    const RENT = { name: 'Rent', amount: 100_000, start: '2026-01-05' };

    /**
     * Test Description: Pays a bill and receives a salary, and finds both in the month and in its year.
     */
    it('Adds up what came in, went out and is still to pay', TEST_TAG_SMOKE, () => {
        seedRecurring(RENT, { name: 'Salary', kind: 'income', amount: 500_000, start: '2026-01-10' });

        monthPage.open();
        monthPage.verifyTotals({ ...NOTHING, 'to-pay': '₹1,000.00' });
        monthPage.pay('Rent');
        monthPage.verifyTotals({ income: '₹0.00', expense: '₹1,000.00', net: '-₹1,000.00', 'to-pay': '₹0.00' });
        monthPage.pay('Salary');

        monthPage.verifyTotals({ income: '₹5,000.00', expense: '₹1,000.00', net: '₹4,000.00', 'to-pay': '₹0.00' });
        monthPage.verifyDue([
            { text: 'Rent2026-01-05₹1,000.00', paid: true },
            { text: 'Salary2026-01-10+₹5,000.00', paid: true },
        ]);
        monthPage.verifyYearRow('Jan', ['₹5,000.00', '₹1,000.00', '₹4,000.00']);
        monthPage.verifyYearRow('Feb', ['₹0.00', '₹0.00', '₹0.00']);
    });

    /**
     * Test Description: Pays one of five weekly due dates and verifies that only that date is paid.
     */
    it('Pays each due date of a weekly payment on its own', TEST_TAG_REGRESSION, () => {
        seedRecurring({ name: 'Milk', amount: 25_000, every: 'weekly', start: '2026-01-01' });

        monthPage.open();
        monthPage.pay('2026-01-15');

        monthPage.verifyDue(
            ['01', '08', '15', '22', '29'].map((day) => ({
                text: `Milk2026-01-${day}₹250.00`,
                paid: day === '15',
            })),
        );
        monthPage.verifyTotals({ income: '₹0.00', expense: '₹250.00', net: '-₹250.00', 'to-pay': '₹1,000.00' });
    });

    /**
     * Test Description: Pays the bill of an older month from that month.
     */
    it('Pays a bill of an older month', TEST_TAG_REGRESSION, () => {
        seedRecurring({ ...RENT, start: '2025-08-05' });

        monthPage.open();
        monthPage.pick('2025-08');
        monthPage.pay('Rent');

        monthPage.verifyDue([{ text: 'Rent2025-08-05₹1,000.00', paid: true }]);
        monthPage.pick('2025-09');
        monthPage.verifyDue([{ text: 'Rent2025-09-05₹1,000.00' }]);
    });

    /**
     * Test Description: Deletes the transaction that paid a bill and verifies that the bill is due again.
     */
    it('Makes a bill due again when its payment is deleted', TEST_TAG_REGRESSION, () => {
        seedRecurring(RENT);

        monthPage.open();
        monthPage.pay('Rent');
        monthPage.verifyDue([{ text: 'Rent2026-01-05₹1,000.00', paid: true }]);

        cy.request('/api/transactions').then(({ body }) => {
            transactionsPage.open();
            transactionsPage.delete(body[0].id);
        });
        transactionsPage.verifyLedger({ count: 0 });

        monthPage.open();
        monthPage.verifyDue([{ text: 'Rent2026-01-05₹1,000.00' }]);
    });

    /**
     * Test Description: Steps and picks other months, over the end of the year, then empties the picker to return.
     */
    it('Changes the month and the year with it', TEST_TAG_REGRESSION, () => {
        seedRecurring(RENT);

        monthPage.open();
        monthPage.step('Previous');
        monthPage.verifyMonth('2025-12');
        monthPage.verifyTotals(NOTHING);
        monthPage.verifyNothingDue();
        monthPage.verifyYear('2025');

        monthPage.step('Next');
        monthPage.step('Next');
        monthPage.verifyMonth('2026-02');
        monthPage.verifyYear('2026');

        monthPage.pick('2024-06');
        monthPage.verifyYear('2024');
        monthPage.clear();
        monthPage.verifyMonth('2026-01');
        monthPage.verifyDue([{ text: 'Rent2026-01-05₹1,000.00' }]);
    });

    /**
     * Test Description: Types a month where the picker is only a text box. Nothing changes until the month is whole, and
     * one that is left half typed goes back to the month shown.
     */
    it('Waits for a whole month where the picker is a text box', TEST_TAG_REGRESSION, () => {
        monthPage.open();
        monthPage.useTextBox();
        monthPage.typeText('2025-1');
        monthPage.verifyMonth('2025-1');
        monthPage.verifyYear('2026');

        monthPage.typeText('2025-12');
        monthPage.verifyYear('2025');

        monthPage.typeText('2024-1');
        monthPage.leaveBox();
        monthPage.verifyMonth('2025-12');
    });

    const monthEnds = [
        { every: 'monthly', start: '2026-01-31', month: '2026-02', due: '2026-02-28' },
        { every: 'monthly', start: '2026-01-31', month: '2026-04', due: '2026-04-30' },
        { every: 'yearly', start: '2024-02-29', month: '2026-02', due: '2026-02-28' },
        { every: 'yearly', start: '2024-02-29', month: '2028-02', due: '2028-02-29' },
    ];

    monthEnds.forEach(({ every, start, month, due }) => {
        /**
         * Test Description: Verifies the due date of a payment that starts on a day some months lack.
         */
        it(`Puts a ${every} payment from ${start} on ${due}`, TEST_TAG_REGRESSION, () => {
            seedRecurring({ name: 'Bill', amount: 10_000, every, start });

            monthPage.open();
            monthPage.pick(month);
            monthPage.verifyDue([{ text: `Bill${due}₹100.00` }]);
        });
    });

    /**
     * Test Description: Fails the load of the payments and verifies that no total is shown as if it were true.
     */
    it('Shows no totals before the payments have loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/recurring', 'Could not load the payments');

        monthPage.open();
        appPage.verifyError('Could not load the payments');
        monthPage.verifyNoTotals();
    });
});
