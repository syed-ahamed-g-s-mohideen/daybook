import modalPage from '../modalPage/modalPage';
import { type BillForm, type EntryOptions } from '../../../../tests/forms';
import { optionLabel } from '../../../../tests/format';
import selectors from './selectors';

type BillsExpectations = {
    count?: number;
    paidCount?: number;
    text?: string | string[];
    cost?: { perYear: string; perMonth: string };
};
type BillActions = { pay?: string[]; stop?: string[]; remove?: string[] };

type BillOrigin = 'today' | 'dashboard' | 'money';

type BillRowExpectations = {
    amount?: string;
    due?: string;
    every?: 'weekly' | 'monthly' | 'yearly';
    isPaid?: boolean;
    canPay?: boolean;
};

/**
 * Recurring bills on the Today page and their list on Money: add, pay, edit, stop and delete.
 */
class RecurringPage {
    /**
     * Adds a recurring payment.
     * @param config - The payment, as ModalPage.configureBill takes it.
     * @param options - Where to start and how to finish.
     * @param options.from - Page whose button opens the form.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example recurringPage.addBill({ title: 'Rent', amount: '15000' }, { from: 'money' });
     */
    addBill(config: BillForm, { from = 'today', submit = {} }: EntryOptions & { from?: BillOrigin } = {}) {
        cy.get(selectors.openFrom[from]).click();
        modalPage.configureBill(config);
        if (submit) modalPage.submit(submit);
    }

    /**
     * Opens the edit dialog of a payment from a list or from the bills of Today.
     * @param name - Name of the payment.
     */
    openBill(name: string) {
        cy.get(selectors.action('Edit', name)).click();
        modalPage.checkDialog({ heading: 'Edit Recurring Payment' });
        modalPage.checkBillForm({ title: name });
    }

    /**
     * Opens a recurring payment and changes it.
     * @param name - Name of the payment.
     * @param config - What to change.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example recurringPage.editBill('Rent', { amount: '16000' });
     */
    editBill(name: string, config: BillForm, { submit = {} }: EntryOptions = {}) {
        this.openBill(name);
        modalPage.configureBill(config);
        if (submit) modalPage.submit(submit);
    }

    /**
     * Pays, stops and deletes recurring payments.
     * @param actions - What to do, in this order.
     * @param actions.pay - Names of payments to mark as paid.
     * @param actions.stop - Names of payments to end today.
     * @param actions.remove - Names of payments to delete.
     * @example recurringPage.configureBills({ pay: ['Rent'] });
     */
    configureBills({ pay = [], stop = [], remove = [] }: BillActions) {
        for (const name of pay) cy.get(selectors.pay(name)).click();
        for (const name of stop) {
            cy.contains(selectors.listed, name).find(selectors.stop).click();
            cy.contains(selectors.listed, name).find(selectors.stop).should('not.exist');
        }
        for (const name of remove) {
            cy.get(selectors.action('Delete', name)).click();
            cy.get(selectors.action('Delete', name)).should('not.exist');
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
     * @example recurringPage.checkBill('Rent', { amount: '₹1,000.00', isPaid: false });
     * @param expected.canPay - Whether it offers "Mark Paid".
     */
    checkBill(name: string, { amount, due, every, isPaid, canPay }: BillRowExpectations) {
        if (canPay !== undefined) cy.get(selectors.pay(name)).should(canPay ? 'be.visible' : 'not.exist');
        if ((due === undefined) !== (every === undefined)) throw new Error('Give date and frequency together');

        const row = selectors.billRow(name);

        cy.get(row).should('have.length', 1);
        if (amount !== undefined) cy.get(row).find(selectors.billAmount).should('have.text', amount);
        if (due !== undefined) {
            cy.get(row)
                .find(selectors.billDetail)
                .should('have.text', `Due ${due} · ${optionLabel(every!)}`);
        }
        if (isPaid !== undefined) {
            cy.get(row)
                .find(selectors.stampPaid)
                .should(isPaid ? 'be.visible' : 'not.exist');
            cy.get(selectors.pay(name)).should(isPaid ? 'not.exist' : 'be.visible');
        }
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
    checkListed(
        kind: 'expense' | 'income',
        name: string,
        { schedule, amount, canStop }: { schedule: string; amount: string; canStop: boolean },
    ) {
        cy.get(selectors.group(kind)).contains(selectors.listed, name).as('payment');
        cy.get('@payment').should('contain.text', `${name}${schedule}${amount}`);
        cy.get('@payment')
            .find(selectors.stop)
            .should(canStop ? 'be.visible' : 'not.exist');
    }

    /**
     * Checks that both lists say that they hold no payment.
     */
    checkNothingListed() {
        cy.get(selectors.listed).should('not.exist');
        cy.get(selectors.group('expense')).should('contain.text', 'No recurring expenses yet.');
        cy.get(selectors.group('income')).should('contain.text', 'No recurring income yet.');
    }

    /**
     * Checks that neither list is shown, as when they could not be loaded.
     */
    checkNoList() {
        cy.get(selectors.group('expense')).should('not.exist');
        cy.get(selectors.group('income')).should('not.exist');
    }

    /**
     * Checks the number of bills, paid stamps, or visible text in the bills card.
     * @param expected - Only what is given is checked.
     * @param expected.count - Number of bills.
     * @param expected.paidCount - Number of paid stamps.
     * @param expected.text - Text to find in the card.
     * @param expected.cost - What the line of the yearly and monthly cost says.
     */
    checkBills({ count, paidCount, text, cost }: BillsExpectations) {
        if (cost !== undefined) {
            cy.get(selectors.cost).should(
                'have.text',
                `Recurring payments cost ${cost.perYear} in 2026, ${cost.perMonth} a month on average.`,
            );
        }
        if (count !== undefined) cy.get(selectors.row).should('have.length', count);
        if (paidCount !== undefined) cy.get(selectors.stampPaid).should('have.length', paidCount);
        if (text !== undefined) {
            const items = Array.isArray(text) ? text : [text];
            items.forEach((item) => cy.get(selectors.card).should('contain.text', item));
        }
    }
}

export default new RecurringPage();
