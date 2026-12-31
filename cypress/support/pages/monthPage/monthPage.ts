import selectors from './selectors';

type Totals = { income: string; expense: string; net: string; 'to-pay': string };

type MonthActions = {
    pick?: string;
    type?: string;
    leave?: boolean;
    step?: ('Previous' | 'Next')[];
    pay?: string[];
};
type MonthExpectations = {
    month?: string;
    totals?: Totals | false;
    due?: { text: string; paid?: boolean }[];
    year?: string;
    yearRows?: { month: string; amounts: [string, string, string] }[];
};

/**
 * The Month page of Money: one month's totals and dues beside its year.
 */
class MonthPage {
    /**
     * Makes the picker a plain text box, which is what Firefox and Safari show on a computer.
     */
    useTextBox() {
        cy.get(selectors.total('income')).should('exist');
        cy.get(selectors.month).then(([input]) => {
            input.setAttribute('type', 'text');
            // There, asking for a month box again leaves a text box, and React asks on every change.
            Object.defineProperty(input, 'type', {
                /**
                 * Keeps the box a text box.
                 * @returns The type that the page reads.
                 */
                get: () => 'text',
                /**
                 * Ignores what the page asks for.
                 */
                set: () => {},
            });
        });
    }

    /**
     * Picks or types a month, moves through the months and pays what is due.
     * @param actions - What to do, in this order.
     * @param actions.pick - Month as YYYY-MM for the month field, or an empty string to empty it and leave it.
     * @param actions.type - Text typed over what the field holds, for a browser without a month field.
     * @param actions.leave - Takes the focus from the field.
     * @param actions.step - Arrows to press, one after the other.
     * @param actions.pay - Names of payments to mark as paid.
     * @example monthPage.configureMonth({ step: ['Next'], pay: ['Rent'] });
     */
    configureMonth({ pick, type, leave, step = [], pay = [] }: MonthActions) {
        if (pick === '') {
            cy.get(selectors.month).clear();
            cy.get(selectors.month).blur();
        } else if (pick !== undefined) {
            cy.get(selectors.month).type(pick);
        }
        if (type !== undefined) cy.get(selectors.month).type(`{selectall}${type}`);
        if (leave) cy.get(selectors.month).blur();
        for (const direction of step) cy.get(selectors.step(direction)).click();
        for (const text of pay) this.payDue(text);
    }

    /**
     * Checks what the page shows of a month.
     * @param expected - Only what is given is checked.
     * @param expected.month - What the picker holds.
     * @param expected.totals - The four totals, or false when neither totals nor year are shown.
     * @param expected.due - Every due date of the month from the top down. An empty array means none.
     * @param expected.year - Year of the card beside the month, which lists all twelve months.
     * @param expected.yearRows - Amounts on the rows of some months of that year.
     * @example monthPage.checkMonth({ month: '2026-01', due: [{ text: 'Rent2026-01-20₹900.00' }] });
     */
    checkMonth({ month, totals, due, year, yearRows }: MonthExpectations) {
        if (month !== undefined) cy.get(selectors.month).should('have.value', month);
        if (totals === false) {
            cy.get(selectors.total('income')).should('not.exist');
            cy.get(selectors.year).should('not.exist');
        } else if (totals) {
            Object.entries(totals).forEach(([name, amount]) => {
                cy.get(selectors.total(name)).should('have.text', amount);
            });
        }
        if (due) this.checkDue(due);
        if (year !== undefined) {
            cy.get(selectors.year).should('contain.text', `Year ${year}`);
            cy.get(selectors.yearRow).should('have.length', 12);
        }
        yearRows?.forEach(({ month: name, amounts }) => {
            cy.contains(selectors.yearRow, name).should('have.text', `${name}${amounts.join('')}`);
        });
    }

    /**
     * Checks the list of due dates.
     * @param rows - Name, date and amount of each, and whether it is paid.
     */
    private checkDue(rows: { text: string; paid?: boolean }[]) {
        if (rows.length === 0) {
            cy.get(selectors.due).should('contain.text', 'No recurring payment in this month.');
            return;
        }
        cy.get(selectors.dueRow).should('have.length', rows.length);
        rows.forEach(({ text, paid = false }, index) => {
            cy.get(selectors.dueRow)
                .eq(index)
                .should('have.text', `${text}${paid ? 'PAID ✓' : 'Mark Paid'}`);
        });
    }

    /**
     * Presses "Mark Paid" of one payment of the month.
     * @param text - Name of the payment, or its day.
     */
    private payDue(text: string) {
        cy.contains(selectors.dueRow, text).contains('button', 'Mark Paid').click();
    }
}

export default new MonthPage();
