import { type BillForm, type EntryOptions } from '../../../forms';
import { optionLabel } from '../../../format';
import { BASE_URL } from '../../utils/browser';
import { click, verifyContains, verifyCount, verifyRow, visible, waitGone } from '../../utils/element';
import { BookShell } from '../bookShell/bookShell';
import selectors from './selectors';

type BillOrigin = keyof typeof selectors.openFrom;

type BillRowExpectations = {
    amount?: string;
    due?: string;
    every?: 'weekly' | 'monthly' | 'yearly';
    isPaid?: boolean;
};

/**
 * Recurring bills: their dialog, and the bills that Today lists.
 */
export class RecurringPage extends BookShell {
    /**
     * Opens the Today page where recurring bills appear.
     */
    async openToday() {
        await this.driver.get(`${BASE_URL}/#/`);
        await visible(this.driver, selectors.billsCard);
    }

    /**
     * Adds a recurring payment.
     * @param config - The payment, as ModalPage.configureBill takes it.
     * @param options - Where to start and how to finish.
     * @param options.from - Page whose button opens the form.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await recurring.addBill({ title: 'Rent', amount: '1200', every: 'monthly' }, { from: 'money' });
     */
    async addBill(config: BillForm, { from = 'today', submit = {} }: EntryOptions & { from?: BillOrigin } = {}) {
        await click(this.driver, selectors.openFrom[from]);
        await this.modal.configureBill(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Marks bills as paid and deletes payments, waiting for each.
     * @param actions - What to do, in this order.
     * @param actions.pay - Names of the bills whose coming date to mark as paid.
     * @param actions.remove - Names of the payments to delete.
     * @example await recurring.configureBills({ pay: ['Rent'] });
     */
    async configureBills({ pay = [], remove = [] }: { pay?: string[]; remove?: string[] }) {
        for (const name of pay) {
            await click(this.driver, selectors.pay(name));
            await waitGone(this.driver, selectors.pay(name));
        }
        for (const name of remove) {
            await click(this.driver, selectors.remove(name));
            await waitGone(this.driver, selectors.remove(name));
        }
    }

    /**
     * Checks the row of one bill, so that an amount or date of another bill cannot pass for it.
     * @param name - Name of the bill.
     * @param expected - Only what is given is checked.
     * @param expected.amount - Amount of one payment.
     * @param expected.due - Due date as YYYY-MM-DD, given together with the frequency.
     * @param expected.every - How often it is due.
     * @param expected.isPaid - Whether it is stamped as paid rather than offered for payment.
     * @throws {Error} When only one of date and frequency is given.
     * @example await recurring.checkBill('Rent', { isPaid: true });
     */
    async checkBill(name: string, { amount, due, every, isPaid }: BillRowExpectations) {
        if ((due === undefined) !== (every === undefined)) throw new Error('Give date and frequency together');

        const detail = due === undefined ? undefined : `Due ${due} · ${optionLabel(every!)}`;
        const stamp = isPaid === undefined ? undefined : isPaid ? 'PAID ✓' : null;
        const pay = isPaid === undefined ? undefined : isPaid ? null : 'Mark Paid';

        await verifyRow(this.driver, selectors.row, `Edit ${name}`, selectors.parts, { amount, detail, stamp, pay });
    }

    /**
     * Checks what the card of Today's bills holds.
     * @param expected - Only what is given is checked.
     * @param expected.count - Number of bills.
     * @param expected.text - Text to find in the card.
     * @example await recurring.checkBills({ count: 1, text: 'Rent' });
     */
    async checkBills({ count, text }: { count?: number; text?: string }) {
        if (count !== undefined) await verifyCount(this.driver, selectors.row, count);
        if (text !== undefined) await verifyContains(this.driver, selectors.billsCard, text);
    }
}
