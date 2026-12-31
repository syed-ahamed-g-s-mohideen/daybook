import selectors from './selectors';

/** Recurring bills on the Today page: mark bills paid, add new bills, edit, or delete them. */
class RecurringPage {
    /** Opens the Today page where recurring bills appear. */
    openToday() {
        cy.visit('/#/');
    }

    /** Opens the page of Money that lists every recurring payment. */
    openList() {
        cy.visit('/#/money/recurring');
    }

    stop(name: string) {
        cy.contains(selectors.listed, name).find(selectors.stop).click();
    }

    /**
     * Opens or deletes a payment from the list.
     * @param action - What to press.
     * @param name - Name of the payment.
     */
    pressOnList(action: 'Edit' | 'Delete', name: string) {
        cy.get(selectors.listAction(action, name)).click();
    }

    /**
     * Checks one payment of the list.
     * @param kind - Whether it goes out or comes in.
     * @param name - Name of the payment.
     * @param expected - Its schedule, its amount, and whether it can still be stopped.
     */
    verifyListed(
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
     *
     */
    verifyNothingListed() {
        cy.get(selectors.listed).should('not.exist');
        cy.get(selectors.group('expense')).should('contain.text', 'No recurring expenses yet.');
        cy.get(selectors.group('income')).should('contain.text', 'No recurring income yet.');
    }

    verifyNoList() {
        cy.get(selectors.group('expense')).should('not.exist');
        cy.get(selectors.group('income')).should('not.exist');
    }

    /**
     * Checks what recurring payments cost this year.
     * @param perYear - Total, as shown.
     * @param perMonth - Average a month, as shown.
     */
    verifyCost(perYear: string, perMonth: string) {
        cy.get(selectors.cost).should(
            'have.text',
            `Recurring payments cost ${perYear} in 2026, ${perMonth} a month on average.`,
        );
    }

    /**
     * Opens the add recurring bill dialog from Today, the overview page, or Money.
     * @param from - Page that holds the button.
     */
    openModal(from: 'today' | 'dashboard' | 'money' = 'today') {
        const map = {
            today: selectors.openFromToday,
            dashboard: selectors.openFromDashboard,
            money: selectors.openFromMoney,
        };
        cy.get(map[from]).click();
    }

    /**
     * Marks a recurring bill as paid.
     * @param id - Id of the recurring bill.
     */
    pay(id: string) {
        cy.get(selectors.pay(id)).click();
    }

    /**
     * Opens the edit dialog for a recurring bill.
     * @param id - Id of the recurring bill.
     */
    edit(id: string) {
        cy.get(selectors.edit(id)).click();
    }

    /**
     * Deletes a recurring bill.
     * @param id - Id of the recurring bill.
     */
    delete(id: string) {
        cy.get(selectors.del(id)).click();
    }

    /**
     * Checks whether a recurring bill can be marked as paid.
     * @param id - Id of the recurring bill.
     * @param isShown - Whether the button should be there.
     */
    verifyCanPay(id: string, isShown: boolean) {
        cy.get(selectors.pay(id)).should(isShown ? 'be.visible' : 'not.exist');
    }

    /**
     * Checks the number of bills, paid stamps, or visible text in the bills card.
     * @param expected - Number of bills and paid stamps, and text to find. Only what is given is checked.
     */
    verifyBills({ count, paidCount, text }: { count?: number; paidCount?: number; text?: string | string[] }) {
        if (count !== undefined) cy.get(selectors.row).should('have.length', count);
        if (paidCount !== undefined) cy.get(selectors.stampPaid).should('have.length', paidCount);
        if (text !== undefined) {
            const items = Array.isArray(text) ? text : [text];
            items.forEach((item) => cy.get(selectors.card).should('contain.text', item));
        }
    }
}

export default new RecurringPage();
