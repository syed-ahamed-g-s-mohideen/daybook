import overviewPage from '@support/pages/overviewPage/overviewPage';
import recurringPage from '@support/pages/recurringPage/recurringPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';
import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { failRequest, holdFirst, watchRequest } from '@support/utils/network';
import { TEST_TAG_REGRESSION } from '@support/utils/tags';

describe('Money overview', () => {
    const MONTH = TODAY.slice(0, 7);
    const NOTHING = { income: '₹0.00', expense: '₹0.00', net: '₹0.00', toPay: '₹0.00' };

    /**
     * Adds an account and recurring payments paid from it.
     * @param payments - Name, amount in hundredths, how often and when.
     */
    const seedRecurring = (payments: object[]) => {
        seedAccount('Bank').then(({ id: accountId }) => {
            payments.forEach((payment) => {
                seed('recurring', { kind: 'expense', category: 'other', ...payment, accountId });
            });
        });
    };

    [{ late: 'figures' }, { late: 'failure', reply: { statusCode: 500, body: { error: 'Too late' } } }].forEach(
        ({ late, reply }) => {
            /**
             * Test Description: Changes month before the first answer arrives, which must then be ignored.
             */
            it(`Ignores the late ${late} of a month that was left`, TEST_TAG_REGRESSION, () => {
                seedRecurring([
                    { name: 'Rent', amount: 100_000, every: 'monthly', start: '2026-01-05', end: '2026-01-31' },
                ]);
                const release = holdFirst('GET', '/api/summary/month', reply);

                overviewPage.open();
                overviewPage.pickMonth('2026-02');
                overviewPage.verifyTotals(NOTHING);
                release();

                overviewPage.verifyTotals(NOTHING);
                overviewPage.verifyNoError();
            });
        },
    );

    /**
     * Test Description: Holds Mark paid while changing month and verifies the new month stays on screen after saving.
     */
    it('Keeps the new month when a payment from the old one finishes saving', TEST_TAG_REGRESSION, () => {
        seedRecurring([
            { name: 'Rent', amount: 100_000, every: 'monthly', start: '2026-01-05', end: '2026-01-31' },
            { name: 'Gym', amount: 50_000, every: 'monthly', start: '2026-04-05', end: '2026-04-30' },
        ]);

        overviewPage.open();
        overviewPage.verifyTotals({ ...NOTHING, toPay: '₹1,000.00' });
        const release = holdFirst('POST', '/api/transactions');
        overviewPage.markPaid('Rent');

        overviewPage.showMonth('2026-04');
        overviewPage.verifyTotals({ ...NOTHING, toPay: '₹500.00' });
        const waitMonth = watchRequest('GET', '/api/summary/month', 'monthReload');
        const waitYear = watchRequest('GET', '/api/summary/year', 'yearReload');

        release();
        waitMonth();
        waitYear();

        overviewPage.verifyTotals({ ...NOTHING, toPay: '₹500.00' });
        overviewPage.verifyDueList(['Gym 2026-04-05₹500.00Mark paid']);
        overviewPage.verifyNoError();
    });

    /**
     * Test Description: Holds Mark paid while changing year and verifies the new year table stays on screen after saving.
     */
    it('Keeps the new year table when a payment from the old year finishes saving', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank').then(({ id: accountId }) => {
            seed('recurring', {
                name: 'Rent',
                kind: 'expense',
                category: 'other',
                amount: 100_000,
                every: 'monthly',
                start: '2026-01-05',
                end: '2026-01-31',
                accountId,
            });
            seed('transactions', {
                date: '2025-12-10',
                kind: 'expense',
                category: 'other',
                amount: 200_000,
                note: 'Laptop',
                accountId,
            });
        });

        overviewPage.open();
        overviewPage.verifyTotals({ ...NOTHING, toPay: '₹1,000.00' });
        overviewPage.verifyYear('2026');
        const release = holdFirst('POST', '/api/transactions');
        overviewPage.markPaid('Rent');

        overviewPage.showMonth('2025-12');
        overviewPage.verifyTotals({ income: '₹0.00', expense: '₹2,000.00', net: '-₹2,000.00', toPay: '₹0.00' });
        overviewPage.verifyYear('2025');
        overviewPage.verifyYearRow('2025-12', ['₹0.00', '₹2,000.00', '-₹2,000.00']);
        const waitMonth = watchRequest('GET', '/api/summary/month', 'monthReload');
        const waitYear = watchRequest('GET', '/api/summary/year', 'yearReload');

        release();
        waitMonth();
        waitYear();

        overviewPage.verifyTotals({ income: '₹0.00', expense: '₹2,000.00', net: '-₹2,000.00', toPay: '₹0.00' });
        overviewPage.verifyYear('2025');
        overviewPage.verifyYearRow('2025-12', ['₹0.00', '₹2,000.00', '-₹2,000.00']);
        overviewPage.verifyNoError();
    });

    /**
     * Test Description: Verifies the yearly cost of weekly, monthly and yearly payments, leaving out
     * income and payments that ended before the year.
     */
    it('Works out what recurring payments cost', TEST_TAG_REGRESSION, () => {
        seedRecurring([
            { name: 'Milk', amount: 10_000, every: 'weekly', start: '2026-01-01' },
            { name: 'Rent', amount: 100_000, every: 'monthly', start: '2026-01-05' },
            { name: 'Insurance', amount: 119_900, every: 'yearly', start: '2026-03-01' },
            { name: 'Old loan', amount: 500_000, every: 'monthly', start: '2025-01-01', end: '2025-12-31' },
            { name: 'Bonus', amount: 900_000, every: 'yearly', start: '2026-04-01', kind: 'income' },
        ]);

        overviewPage.open();
        overviewPage.verifyRecurringCost('₹1,541.58', '₹18,499.00');
    });

    /**
     * Test Description: Stops a recurring payment and verifies that the year's total drops to only the dates before the stop.
     */
    it('Lowers the yearly recurring cost when a payment is stopped', TEST_TAG_REGRESSION, () => {
        seedRecurring([{ name: 'Rent', amount: 100_000, every: 'monthly', start: '2026-01-05' }]);

        overviewPage.open();
        overviewPage.verifyRecurringCost('₹1,000.00', '₹12,000.00');

        recurringPage.open();
        recurringPage.stop('Rent');

        overviewPage.open();
        overviewPage.verifyRecurringCost('₹83.33', '₹1,000.00');
    });

    /**
     * Test Description: Pays one of five weekly due dates and verifies that only that date is paid.
     */
    it('Pays each due date of a weekly payment on its own', TEST_TAG_REGRESSION, () => {
        seedRecurring([{ name: 'Milk', amount: 25_000, every: 'weekly', start: '2026-01-01' }]);

        overviewPage.open();
        overviewPage.verifyTotals({ ...NOTHING, toPay: '₹1,250.00' });
        overviewPage.markPaid('2026-01-15');
        overviewPage.verifyTotals({ income: '₹0.00', expense: '₹250.00', net: '-₹250.00', toPay: '₹1,000.00' });
        overviewPage.verifyDueList([
            'Milk 2026-01-01₹250.00Mark paid',
            'Milk 2026-01-08₹250.00Mark paid',
            'Milk 2026-01-15₹250.00Paid',
            'Milk 2026-01-22₹250.00Mark paid',
            'Milk 2026-01-29₹250.00Mark paid',
        ]);
    });

    /**
     * Test Description: Deletes the transaction that paid a bill and verifies that the bill is due again.
     */
    it('Makes a bill due again when its payment is deleted', TEST_TAG_REGRESSION, () => {
        seedRecurring([{ name: 'Rent', amount: 100_000, every: 'monthly', start: '2026-01-05' }]);

        overviewPage.open();
        overviewPage.markPaid('Rent');
        overviewPage.verifyDueList(['Rent 2026-01-05₹1,000.00Paid']);

        transactionsPage.open();
        transactionsPage.delete('Rent');
        transactionsPage.verifyNoTransactions();

        overviewPage.open();
        overviewPage.verifyDueList(['Rent 2026-01-05₹1,000.00Mark paid']);
        overviewPage.verifyTotals({ ...NOTHING, toPay: '₹1,000.00' });
    });

    /**
     * Test Description: Picks an empty month of another year, then empties the picker to return to this month.
     */
    it('Changes the month and the year with it', TEST_TAG_REGRESSION, () => {
        seedRecurring([{ name: 'Rent', amount: 100_000, every: 'monthly', start: '2026-01-05' }]);

        overviewPage.open();
        overviewPage.showMonth('2025-12');
        overviewPage.verifyTotals(NOTHING);
        overviewPage.verifyQuietMonth();
        overviewPage.verifyYear('2025');

        overviewPage.clearMonth();
        overviewPage.verifyMonth(MONTH);
        overviewPage.verifyYear('2026');
        overviewPage.verifyDueList(['Rent 2026-01-05₹1,000.00Mark paid']);
    });

    /**
     * Test Description: Fails the month's summary and verifies the message and that no total is shown.
     */
    it('Says why the month cannot be loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/summary/month', 'Could not load the month');

        overviewPage.open();
        overviewPage.verifyError('Could not load the month');
        overviewPage.verifyNoTotals();
        overviewPage.verifyNoQuietMessages();
        overviewPage.verifyYear('2026');
    });

    /**
     * Test Description: Fails only the year's summary and verifies that the month is still shown.
     */
    it('Shows the month when the year cannot be loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/summary/year', 'Could not load the year');

        overviewPage.open();
        overviewPage.verifyError('Could not load the year');
        overviewPage.verifyTotals(NOTHING);
        overviewPage.verifyYear('2026', 0);
        overviewPage.verifyNoRecurringCost();
    });

    /**
     * Test Description: Fails the next month and verifies that the old month's figures are not left under it.
     */
    it('Shows no figures of the old month when the new one cannot be loaded', TEST_TAG_REGRESSION, () => {
        seedRecurring([{ name: 'Rent', amount: 100_000, every: 'monthly', start: '2026-01-05' }]);

        overviewPage.open();
        overviewPage.verifyTotals({ ...NOTHING, toPay: '₹1,000.00' });
        failRequest('GET', '/api/summary/month', 'Could not load the month');
        overviewPage.showMonth('2025-12');

        overviewPage.verifyError('Could not load the month');
        overviewPage.verifyNoTotals();
    });

    /**
     * Test Description: Types a month into a picker that is only a text box and verifies that nothing is
     * asked for or refused until the month is whole.
     */
    it('Waits for a whole month where the picker is a text box', TEST_TAG_REGRESSION, () => {
        seedRecurring([{ name: 'Rent', amount: 100_000, every: 'monthly', start: '2026-01-05' }]);

        overviewPage.open();
        overviewPage.useTextBoxForMonth();
        overviewPage.typeMonth('2025-1');
        overviewPage.verifyMonth('2025-1');
        overviewPage.verifyNoError();
        overviewPage.verifyYear('2026');

        overviewPage.typeMonth('2025-12');
        overviewPage.verifyYear('2025');
        overviewPage.verifyTotals(NOTHING);
    });

    /**
     * Test Description: Empties a picker that is only a text box, types another month, and leaves one half
     * typed, which then goes back to the month shown.
     */
    it('Lets a month text box be emptied and typed again', TEST_TAG_REGRESSION, () => {
        overviewPage.open();
        overviewPage.useTextBoxForMonth();
        overviewPage.emptyTextBox();
        overviewPage.verifyMonth('');

        overviewPage.typeMonth('2025-12');
        overviewPage.verifyMonth('2025-12');
        overviewPage.verifyYear('2025');

        overviewPage.typeMonth('2024-1');
        overviewPage.leaveMonthBox();
        overviewPage.verifyMonth('2025-12');
    });
});
