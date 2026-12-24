import selectors from './selectors';

type Totals = { income: string; expense: string; net: string; toPay: string };

/** The money overview: one month and its year. */
class OverviewPage {
    /** Opens the page. */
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

    /**
     * Picks a month without waiting for the current one.
     * @param month - Month as YYYY-MM.
     */
    pickMonth(month: string) {
        cy.get(selectors.month).type(month);
    }

    /** Verifies that no failure is shown. */
    verifyNoError() {
        cy.get(selectors.error).should('not.exist');
    }

    /** Empties the month picker. */
    clearMonth() {
        cy.get(selectors.month).clear();
    }

    /**
     * Marks a due date of the month as paid.
     * @param text - Payment name, or its due date when the name repeats.
     */
    markPaid(text: string) {
        cy.contains(selectors.dueRow, text).contains(selectors.button, 'Mark paid').click();
    }

    /**
     * Verifies the chosen month.
     * @param month - Month as YYYY-MM.
     */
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

    /** Verifies that the totals are not shown. */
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

    /** Verifies the messages of a month with no spending and no recurring payment. */
    verifyQuietMonth() {
        cy.get(selectors.categories).should('contain.text', 'Nothing spent in this month.');
        cy.get(selectors.due).should('contain.text', 'No recurring payment in this month.');
    }

    /**
     * Verifies one row of the year table.
     * @param month - Month as YYYY-MM.
     * @param amounts - Received, spent and left over, as shown.
     */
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
     * Verifies what recurring payments cost.
     * @param perMonth - Average a month, as shown.
     * @param perYear - A year, as shown.
     */
    verifyRecurringCost(perMonth: string, perYear: string) {
        cy.get(selectors.recurringCost).should(
            'have.text',
            `Recurring payments cost ${perMonth} a month on average, ${perYear} a year.`,
        );
    }

    /**
     * Verifies the failure shown under the heading.
     * @param message - Expected message.
     */
    verifyError(message: string) {
        cy.get(selectors.error).should('have.text', message);
    }
}

export default new OverviewPage();
