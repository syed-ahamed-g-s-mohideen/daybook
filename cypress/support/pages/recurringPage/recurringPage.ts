import selectors from './selectors';

/** Recurring bills on the Today page: mark bills paid, add new bills, edit, or delete them. */
class RecurringPage {
    /** Opens the Today page where recurring bills appear. */
    openToday() {
        cy.visit('/#/');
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
