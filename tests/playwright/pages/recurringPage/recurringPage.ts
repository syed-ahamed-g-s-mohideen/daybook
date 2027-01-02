import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import { type BillForm, type EntryOptions } from '../../../forms';
import { optionLabel } from '../../../format';
import selectors from './selectors';

type BillsExpectations = {
    count?: number;
    paidCount?: number;
    text?: string | string[];
    cost?: { perYear: string; perMonth: string };
};
type BillActions = { pay?: string[]; stop?: string[]; remove?: string[]; times?: 1 | 2 };

type BillRowExpectations = {
    amount?: string;
    due?: string;
    every?: 'weekly' | 'monthly' | 'yearly';
    isPaid?: boolean;
    canPay?: boolean;
};

type BillOrigin = 'today' | 'dashboard' | 'money';

/**
 * Page object of recurring bills.
 */
export class RecurringPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    /**
     * Binds recurring payments to a browser page.
     * @param page - Page that shows the book.
     */
    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    /**
     * Adds a recurring payment.
     * @param config - The payment, as ModalPage.configureBill takes it.
     * @param options - Where to start and how to finish.
     * @param options.from - Page whose button opens the form.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await recurringPage.addBill({ title: 'Rent', amount: '15000' }, { from: 'money' });
     */
    async addBill(config: BillForm, { from = 'today', submit = {} }: EntryOptions & { from?: BillOrigin } = {}) {
        await this.reveal(this.selectors.openFrom[from]);
        await this.selectors.openFrom[from].click();
        await this.modal.configureBill(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Opens the edit dialog of a payment from a list or from the bills of Today.
     * @param name - Name of the payment.
     */
    async openBill(name: string) {
        await this.reveal(this.selectors.action('Edit', name));
        await this.selectors.action('Edit', name).click();
        await this.modal.checkDialog({ heading: 'Edit Recurring Payment' });
        await this.modal.checkBillForm({ title: name });
    }

    /**
     * Opens a recurring payment and changes it.
     * @param name - Name of the payment.
     * @param config - What to change.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await recurringPage.editBill('Rent', { amount: '16000' });
     */
    async editBill(name: string, config: BillForm, { submit = {} }: EntryOptions = {}) {
        await this.openBill(name);
        await this.modal.configureBill(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Pays, stops and deletes recurring payments.
     * @param actions - What to do, in this order.
     * @param actions.pay - Names of payments to mark as paid.
     * @param actions.stop - Names of payments to end today.
     * @param actions.remove - Names of payments to delete.
     * @param actions.times - 2 presses "Mark Paid" twice in a row.
     * @example await recurringPage.configureBills({ pay: ['Rent'] });
     */
    async configureBills({ pay = [], stop = [], remove = [], times = 1 }: BillActions) {
        for (const name of pay) {
            await this.reveal(this.selectors.pay(name));
            const button = this.selectors.pay(name);
            if (times === 2) await button.dblclick();
            else await button.click();
        }
        for (const name of stop) {
            const listed = this.selectors.listed(name);
            await this.reveal(listed);
            await listed.locator(this.selectors.stop).click();
            await expect(listed.locator(this.selectors.stop)).toBeHidden();
        }
        for (const name of remove) {
            await this.reveal(this.selectors.action('Delete', name));
            await this.selectors.action('Delete', name).click();
            await expect(this.selectors.action('Delete', name)).toHaveCount(0);
        }
    }

    /**
     * Checks the row of one bill.
     * @param name - Name of the bill.
     * @param expected - Only what is given is checked.
     * @param expected.amount - Amount of one payment.
     * @param expected.due - Due date as YYYY-MM-DD.
     * @param expected.every - How often it is due, checked together with the date.
     * @param expected.isPaid - Stamped as paid.
     * @param expected.canPay - Whether the button that marks it paid is offered.
     * @throws {Error} When a frequency is given without a date.
     * @example await recurring.checkBill('Rent', { due: '2026-06-05', isPaid: true });
     */
    async checkBill(name: string, { amount, due, every, isPaid, canPay }: BillRowExpectations) {
        await this.reveal(this.selectors.row(name));
        if (every !== undefined && due === undefined) throw new Error('Give a due date with the frequency');

        const row = this.selectors.row(name);

        await expect(row).toHaveCount(1);
        if (amount !== undefined) await expect(row.locator(this.selectors.billAmount)).toHaveText(amount);
        if (due !== undefined) {
            const line = row.locator(this.selectors.billDetail);

            if (every === undefined) await expect(line).toContainText(`Due ${due} · `);
            else await expect(line).toHaveText(`Due ${due} · ${optionLabel(every)}`);
        }
        if (isPaid !== undefined) {
            await expect(row.locator(this.selectors.stampPaid)).toHaveText(isPaid ? ['PAID ✓'] : []);
            await expect(this.selectors.pay(name)).toBeVisible({ visible: !isPaid });
        }
        if (canPay !== undefined) await expect(this.selectors.pay(name)).toBeVisible({ visible: canPay });
    }

    /**
     * Checks one payment of the list.
     * @param kind - Whether it goes out or comes in.
     * @param name - Name of the payment.
     * @param expected - What the list says about it.
     * @param expected.schedule - How often and between which days.
     * @param expected.amount - Amount of one payment.
     * @param expected.canStop - Whether it can still be stopped.
     */
    async checkListed(
        kind: 'expense' | 'income',
        name: string,
        { schedule, amount, canStop }: { schedule?: string; amount?: string; canStop?: boolean },
    ) {
        await this.reveal(this.selectors.group(kind));
        const payment = this.selectors.group(kind).locator(this.selectors.listed(name));

        await expect(payment).toHaveCount(1);
        if (schedule !== undefined) await expect(payment).toContainText(schedule);
        if (amount !== undefined) await expect(payment).toContainText(amount);
        if (canStop !== undefined) {
            await expect(payment.locator(this.selectors.stop)).toBeVisible({ visible: canStop });
        }
    }

    /**
     * Checks the number of bills, paid stamps, or visible text in the bills card.
     * @param expected - Only what is given is checked.
     * @param expected.count - Number of bills.
     * @param expected.paidCount - Number of paid stamps.
     * @param expected.text - Text to find in the card.
     * @param expected.cost - Shown `perYear` and `perMonth`.
     */
    async checkBills({ count, paidCount, text, cost }: BillsExpectations) {
        await this.reveal(this.selectors.billsCard);
        if (cost !== undefined)
            await expect(this.selectors.cost).toHaveText(
                `Recurring payments cost ${cost.perYear} in 2026, ${cost.perMonth} a month on average.`,
            );
        if (count !== undefined) await expect(this.selectors.rows).toHaveCount(count);
        if (paidCount !== undefined) await expect(this.selectors.stampPaid).toHaveCount(paidCount);
        for (const item of [text ?? []].flat()) await expect(this.selectors.billsCard).toContainText(item);
    }
}
