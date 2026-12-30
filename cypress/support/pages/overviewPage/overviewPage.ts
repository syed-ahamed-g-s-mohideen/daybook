import selectors from './selectors';

type Totals = { income: string; expense: string; net: string; toPay: string };

/** The money overview: one month and its year. */
class OverviewPage {
    open() {
        cy.visit('/#/money');
        cy.get(selectors.title).should('have.text', 'Money');
    }

    /**
     * Shows another month, once this one has loaded. A slower first answer would otherwise replace it.
     * @param month - Month as YYYY-MM.
     */
    showMonth(month: string) {
        cy.get(selectors.income).should('exist');
        cy.get(selectors.yearRow).should('exist');
        cy.get(selectors.month).type(month);
    }

    /** Makes the picker a plain text box, which is what Firefox and Safari show on a computer. */
    useTextBoxForMonth() {
        cy.get(selectors.income).should('exist');
        cy.get(selectors.month).then(([input]) => {
            input.setAttribute('type', 'text');
            // There, asking for a month box again leaves a text box, and React asks on every change.
            Object.defineProperty(input, 'type', { get: () => 'text', set: () => {} });
        });
    }

    typeMonth(text: string) {
        cy.get(selectors.month).type(`{selectall}${text}`);
    }

    emptyTextBox() {
        cy.get(selectors.month).type('{selectall}{backspace}');
    }

    leaveMonthBox() {
        cy.get(selectors.month).blur();
    }

    pickMonth(month: string) {
        cy.get(selectors.month).type(month); // does not wait for the current month to load
    }

    verifyNoError() {
        cy.get(selectors.error).should('not.exist');
    }

    // The box shows the month in use once it is left.
    clearMonth() {
        cy.get(selectors.month).clear();
        cy.get(selectors.month).blur();
    }

    markPaid(text: string) {
        cy.contains(selectors.dueRow, text).find(selectors.markPaid).click(); // a payment name, or a due date when the name repeats
    }

    verifyMonth(month: string) {
        cy.get(selectors.month).should('have.value', month);
    }

    /**
     * Verifies the four totals of the month.
     * @param totals - Expected amounts, as shown.
     */
    verifyTotals(totals: Totals) {
        cy.get(selectors.income).should('have.text', totals.income);
        cy.get(selectors.expense).should('have.text', totals.expense);
        cy.get(selectors.net).should('have.text', totals.net);
        cy.get(selectors.toPay).should('have.text', totals.toPay);
    }

    verifyNoTotals() {
        cy.get(selectors.income).should('not.exist');
        cy.get(selectors.toPay).should('not.exist');
    }

    /**
     * Verifies the categories, largest first, and the width of each bar.
     * @param rows - Name, amount and share in percent of each.
     */
    verifyCategories(rows: { name: string; amount: string; share: number }[]) {
        cy.get(selectors.categoryRow).should('have.length', rows.length);
        rows.forEach(({ name, amount, share }, index) => {
            cy.get(selectors.categoryRow).eq(index).should('have.text', `${name}${amount}`);
            cy.get(selectors.categoryRow)
                .eq(index)
                .find(selectors.bar)
                .should(($bar) => expect(parseFloat($bar[0].style.width)).to.be.closeTo(share, 0.001));
        });
    }

    /**
     * Verifies every due date of the month, in order.
     * @param rows - Name, date, amount and "Paid" or "Mark paid" of each, as shown together.
     */
    verifyDueList(rows: string[]) {
        cy.get(selectors.dueRow).should('have.length', rows.length);
        rows.forEach((row, index) => cy.get(selectors.dueRow).eq(index).should('have.text', row));
    }

    verifyQuietMonth() {
        cy.get(selectors.categories).should('contain.text', 'Nothing spent in this month.');
        cy.get(selectors.due).should('contain.text', 'No recurring payment in this month.');
    }

    verifyYearRow(month: string, amounts: [string, string, string]) {
        cy.contains(selectors.yearRow, month).should('have.text', `${month}${amounts.join('')}`);
    }

    /**
     * Verifies the year shown and how many months it lists.
     * @param year - Full year.
     * @param rows - Rows expected in the table.
     */
    verifyYear(year: string, rows = 12) {
        cy.get(selectors.yearHeading).should('have.text', `Year ${year}`);
        cy.get(selectors.yearRow).should('have.length', rows);
    }

    /**
     * Verifies what recurring payments cost for a year.
     * @param perMonth - Average a month, as shown.
     * @param perYear - Total for the year, as shown.
     * @param year - Full year.
     */
    verifyRecurringCost(perMonth: string, perYear: string, year = '2026') {
        cy.get(selectors.recurringCost).should(
            'have.text',
            `Recurring payments come to ${perYear} in ${year}, ${perMonth} a month on average.`,
        );
    }

    verifyNoRecurringCost() {
        cy.get(selectors.recurringCost).should('not.exist');
    }

    verifyNoQuietMessages() {
        cy.get(selectors.categories).should('not.contain.text', 'Nothing spent');
        cy.get(selectors.due).should('not.contain.text', 'No recurring payment');
    }

    verifyNothingClaimed() {
        this.verifyNoQuietMessages();
        this.verifyNoRecurringCost();
    }

    verifyError(message: string) {
        cy.get(selectors.error).should('have.text', message);
    }
}

export default new OverviewPage();
