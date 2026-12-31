import selectors from './selectors';

type Totals = { income: string; expense: string; net: string; 'to-pay': string };

/** The Month page of Money: one month's totals and dues beside its year. */
class MonthPage {
    open() {
        cy.visit('/#/money/month');
    }

    /**
     * Shows another month by the picker.
     * @param month - Month as YYYY-MM.
     */
    pick(month: string) {
        cy.get(selectors.month).type(month);
    }

    step(dir: 'Previous' | 'Next') {
        cy.get(selectors.step(dir)).click();
    }

    /** Empties the picker and leaves it. */
    clear() {
        cy.get(selectors.month).clear();
        cy.get(selectors.month).blur();
    }

    /** Makes the picker a plain text box, which is what Firefox and Safari show on a computer. */
    useTextBox() {
        cy.get(selectors.total('income')).should('exist');
        cy.get(selectors.month).then(([input]) => {
            input.setAttribute('type', 'text');
            // There, asking for a month box again leaves a text box, and React asks on every change.
            Object.defineProperty(input, 'type', { get: () => 'text', set: () => {} });
        });
    }

    typeText(text: string) {
        cy.get(selectors.month).type(`{selectall}${text}`);
    }

    leaveBox() {
        cy.get(selectors.month).blur();
    }

    /**
     * Marks a payment as paid.
     * @param text - Name, or due date when the name repeats.
     */
    pay(text: string) {
        cy.contains(selectors.dueRow, text).contains('button', 'Mark Paid').click();
    }

    verifyMonth(month: string) {
        cy.get(selectors.month).should('have.value', month);
    }

    /**
     * Checks the four totals of the month.
     * @param totals - Amounts as shown.
     */
    verifyTotals(totals: Totals) {
        Object.entries(totals).forEach(([name, amount]) => {
            cy.get(selectors.total(name)).should('have.text', amount);
        });
    }

    verifyNoTotals() {
        cy.get(selectors.total('income')).should('not.exist');
        cy.get(selectors.year).should('not.exist');
    }

    /**
     * Checks every due date of the month, in order.
     * @param rows - Name, date and amount of each, and whether it is paid.
     */
    verifyDue(rows: { text: string; paid?: boolean }[]) {
        cy.get(selectors.dueRow).should('have.length', rows.length);
        rows.forEach(({ text, paid = false }, index) => {
            cy.get(selectors.dueRow)
                .eq(index)
                .should('have.text', `${text}${paid ? 'PAID ✓' : 'Mark Paid'}`);
        });
    }

    verifyNothingDue() {
        cy.get(selectors.due).should('contain.text', 'No recurring payment in this month.');
    }

    verifyYear(year: string) {
        cy.get(selectors.year).should('contain.text', `Year ${year}`);
        cy.get(selectors.yearRow).should('have.length', 12);
    }

    verifyYearRow(month: string, amounts: [string, string, string]) {
        cy.contains(selectors.yearRow, month).should('have.text', `${month}${amounts.join('')}`);
    }
}

export default new MonthPage();
