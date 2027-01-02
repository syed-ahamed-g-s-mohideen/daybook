import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import selectors from './selectors';

type Totals = { income: string; expense: string; net: string; 'to-pay': string };

type MonthExpectations = {
    month?: string;
    totals?: Partial<Totals>;
    due?: { text: string; paid?: boolean }[];
    year?: string;
    yearRows?: { month: string; amounts: [string, string, string] }[];
};

/**
 * The Month page of Money: one month's totals and dues beside its year.
 */
export class MonthPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    /**
     * Binds the month page to a browser page.
     * @param page - Page that shows the book.
     */
    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    /**
     * Moves through the months and pays what is due.
     * @param actions - What to do, in this order.
     * @param actions.step - Arrows to press, one after the other.
     * @param actions.pay - Names of payments to mark as paid.
     * @example await monthPage.configureMonth({ step: ['Next'], pay: ['Rent'] });
     */
    async configureMonth({ step = [], pay = [] }: { step?: ('Previous' | 'Next')[]; pay?: string[] }) {
        for (const direction of step) {
            await this.reveal(this.selectors.step(direction));
            await this.selectors.step(direction).click();
        }
        for (const text of pay) {
            const due = this.selectors.due(text);
            await due.getByRole('button', { name: /^Mark Paid/ }).click();
            await expect(due).toContainText('PAID');
        }
    }

    /**
     * Checks what the page shows of a month.
     * @param expected - Only what is given is checked.
     * @param expected.month - What the picker holds, as YYYY-MM.
     * @param expected.totals - Totals of the month; only the given ones are checked.
     * @param expected.due - Due dates of the month, top down.
     * @param expected.year - Year of the twelve-month card.
     * @param expected.yearRows - Amounts on the rows of some months of that year.
     * @example await monthPage.checkMonth({ totals: { 'to-pay': '₹16,199.00' } });
     */
    async checkMonth({ month, totals, due, year, yearRows }: MonthExpectations) {
        if (month !== undefined) {
            await this.reveal(this.selectors.month);
            await expect(this.selectors.month).toHaveValue(month);
        }
        for (const [name, amount] of Object.entries(totals ?? {})) {
            await expect(this.selectors.total(name)).toHaveText(amount);
        }
        if (month !== undefined || totals || due) await this.reveal(this.selectors.month);
        if (due) {
            await expect(this.selectors.dueRows).toHaveText(
                due.map(({ text, paid }) => `${text}${paid ? 'PAID ✓' : 'Mark Paid'}`),
            );
        }
        if (year !== undefined || yearRows) await this.reveal(this.selectors.year);
        if (year !== undefined) {
            await expect(this.selectors.year).toContainText(`Year ${year}`);
            await expect(this.selectors.yearRows).toHaveCount(12);
        }
        for (const { month: name, amounts } of yearRows ?? []) {
            await expect(this.selectors.yearRow(name)).toHaveText(`${name}${amounts.join('')}`);
        }
    }
}
