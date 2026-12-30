import type { WebDriver } from 'selenium-webdriver';
import { AccountsPage } from '../pages/accountsPage/accountsPage';
import { OverviewPage } from '../pages/overviewPage/overviewPage';
import { RecurringPage } from '../pages/recurringPage/recurringPage';
import { TransactionsPage } from '../pages/transactionsPage/transactionsPage';
import { useBrowser } from '../utils/hooks';

/**
 * Reads the browser's current local calendar day so assertions match the browser's clock and timezone
 * instead of a date frozen at module load.
 * @param driver - The running browser.
 * @returns Date as YYYY-MM-DD in the browser's local timezone.
 */
async function readBrowserLocalDay(driver: WebDriver): Promise<string> {
    return driver.executeScript<string>(`
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        return year + '-' + month + '-' + day;
    `);
}

describe('Money', () => {
    const browser = useBrowser();

    // Test Description: income, a purchase and a transfer move the balances and totals by the right amounts,
    // an account with payments cannot be deleted, and deleting the purchase gives the money back.
    it('keeps balances and totals right as money moves', async () => {
        const accounts = new AccountsPage(browser());
        const transactions = new TransactionsPage(browser());
        const overview = new OverviewPage(browser());

        await accounts.open();
        await accounts.addAccount('Bank', 'Bank', '10000');
        await accounts.addAccount('Wallet', 'Cash', '500');
        await accounts.verifyAccounts(['Bank ₹10,000.00', 'Wallet ₹500.00']);

        await transactions.open();
        const today = await readBrowserLocalDay(browser());
        const salary = `Salary ${today} - Bank +₹2,000.00`;
        const lunch = `Lunch ${today} - Wallet -₹250.00`;
        const withdrawal = `Cash withdrawal ${today} - Bank to Wallet ₹1,000.00`;

        await transactions.add({
            kind: 'Income',
            amount: '2000',
            account: 'Bank',
            category: 'Salary',
            note: 'Salary',
        });
        await transactions.add({ kind: 'Expense', amount: '250', account: 'Wallet', category: 'Food', note: 'Lunch' });
        await transactions.add({
            kind: 'Transfer',
            amount: '1000',
            account: 'Bank',
            toAccount: 'Wallet',
            category: 'Other',
            note: 'Cash withdrawal',
        });
        await transactions.verifyTransactions([salary, lunch, withdrawal]);

        await accounts.open();
        await accounts.verifyAccounts(['Bank ₹11,000.00', 'Wallet ₹1,250.00']);

        await overview.open();
        await overview.verifyTotals({
            received: '₹2,000.00',
            spent: '₹250.00',
            leftOver: '₹1,750.00',
            toPay: '₹0.00',
        });
        await overview.verifyCategories(['Food ₹250.00']);

        await accounts.open();
        await accounts.deleteAccount('Wallet');
        await accounts.verifyError('This account has payments. Remove them first.');
        await accounts.verifyAccounts(['Bank ₹11,000.00', 'Wallet ₹1,250.00']);

        await transactions.open();
        await transactions.delete('Lunch');
        await transactions.verifyTransactions([salary, withdrawal]);

        await accounts.open();
        await accounts.verifyAccounts(['Bank ₹11,000.00', 'Wallet ₹1,500.00']);
    });

    // Test Description: a recurring payment is due, is paid once, is counted in the totals, and stays in
    // the history after the payment is stopped and deleted.
    it('pays, stops and deletes a recurring payment', async () => {
        const accounts = new AccountsPage(browser());
        const transactions = new TransactionsPage(browser());
        const recurring = new RecurringPage(browser());
        const overview = new OverviewPage(browser());

        await accounts.open();
        await accounts.addAccount('Bank', 'Bank', '10000');
        await recurring.open();
        const started = await readBrowserLocalDay(browser());
        await recurring.addMonthly('Rent', '1200', 'Bank', 'Rent');
        await recurring.verifyPayments([`Rent Monthly from ${started} ₹1,200.00 Stop`]);

        const monthsLeft = 13 - Number(started.slice(5, 7));
        const inr = (hundredths: number) =>
            `₹${(hundredths / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        const yearTotal = 120_000 * monthsLeft;

        await overview.open();
        await overview.verifyTotals({ received: '₹0.00', spent: '₹0.00', leftOver: '₹0.00', toPay: '₹1,200.00' });
        await overview.verifyDue([`Rent ${started} ₹1,200.00 Mark paid`]);
        await overview.verifyRecurringCost(
            `Recurring payments come to ${inr(yearTotal)} in ${started.slice(0, 4)}, ${inr(Math.round(yearTotal / 12))} a month on average.`,
        );

        const paidDay = await readBrowserLocalDay(browser());
        await overview.markPaid('Rent');
        await overview.verifyDue([`Rent ${started} ₹1,200.00 Paid`]);
        await overview.verifyTotals({ received: '₹0.00', spent: '₹1,200.00', leftOver: '-₹1,200.00', toPay: '₹0.00' });

        await transactions.open();
        await transactions.verifyTransactions([`Rent ${paidDay} - Bank -₹1,200.00`]);
        await accounts.open();
        await accounts.verifyAccounts(['Bank ₹8,800.00']);

        await recurring.open();
        const stoppedDay = await readBrowserLocalDay(browser());
        await recurring.stop('Rent');
        await recurring.verifyPayments([`Rent Monthly from ${started} until ${stoppedDay} ₹1,200.00`]);
        await recurring.delete('Rent');
        await recurring.verifyNoPayments();

        await accounts.open();
        await accounts.verifyAccounts(['Bank ₹8,800.00']);
    });
});
