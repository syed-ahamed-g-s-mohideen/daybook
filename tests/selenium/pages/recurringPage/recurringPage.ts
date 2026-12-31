import { By, type WebDriver } from 'selenium-webdriver';
import { BASE_URL } from '../../utils/browser';
import {
    click,
    fill,
    selectBookOption,
    selectBookOptionByText,
    textsOf,
    verifyShows,
    visible,
    waitGone,
    withText,
} from '../../utils/element';
import selectors from './selectors';

export type BillOrigin = 'today' | 'money' | 'dashboard';

export type NewBill = {
    name: string;
    amount: string;
    every: 'weekly' | 'monthly' | 'yearly';
    category: string;
    account?: string;
};

/** Recurring bill modal and Today bill pay, edit and delete assertions. */
export class RecurringPage {
    constructor(private readonly driver: WebDriver) {}

    async open() {
        await this.driver.get(`${BASE_URL}/#/`);
        await visible(this.driver, selectors.billsCard);
    }

    /**
     * Adds a recurring bill via the modal opened from Today, Money or Dashboard.
     * @param entry - Bill details.
     * @param from - Chapter button used to open the recurring bill modal.
     */
    async add(entry: NewBill, from: BillOrigin = 'today') {
        const trigger =
            from === 'money'
                ? selectors.openFromMoney
                : from === 'dashboard'
                  ? selectors.openFromDashboard
                  : selectors.openFromToday;

        await click(this.driver, trigger);
        await visible(this.driver, selectors.modalForm);
        await fill(this.driver, selectors.title, entry.name);
        await fill(this.driver, selectors.amount, entry.amount);
        await selectBookOption(this.driver, 'every', entry.every);
        await selectBookOption(this.driver, 'category', entry.category.toLowerCase());
        if (entry.account) await selectBookOptionByText(this.driver, 'billAccount', entry.account);
        await click(this.driver, selectors.modalSubmit);
        await waitGone(this.driver, selectors.modalBackdrop);
        if (from === 'today') await withText(this.driver, selectors.payment, entry.name);
    }

    /**
     * Opens the edit modal for a bill row on Today and updates any supplied fields.
     * @param currentName - Existing bill name.
     * @param updates - Fields to replace.
     */
    async edit(currentName: string, updates: Partial<Pick<NewBill, 'name' | 'amount' | 'every' | 'category'>>) {
        const row = await withText(this.driver, selectors.payment, currentName);

        await row.findElement(By.css(selectors.edit)).click();
        await visible(this.driver, selectors.modalForm);
        if (updates.name !== undefined) await fill(this.driver, selectors.title, updates.name);
        if (updates.amount !== undefined) await fill(this.driver, selectors.amount, updates.amount);
        if (updates.every) await selectBookOption(this.driver, 'every', updates.every);
        if (updates.category) await selectBookOption(this.driver, 'category', updates.category.toLowerCase());
        await click(this.driver, selectors.modalSubmit);
        await waitGone(this.driver, selectors.modalBackdrop);
        await withText(this.driver, selectors.payment, updates.name ?? currentName);
    }

    /** @param name - Recurring bill to mark paid on Today. */
    async markPaid(name: string) {
        const row = await withText(this.driver, selectors.payment, name);

        await row.findElement(By.css(selectors.pay)).click();
    }

    /** @param name - Recurring bill to delete on Today. */
    async delete(name: string) {
        const row = await withText(this.driver, selectors.payment, name);

        await row.findElement(By.css(selectors.remove)).click();
    }

    /**
     * Verifies a recurring bill row shows every expected text fragment (e.g. name, amount, "PAID ✓").
     * @param name - Bill name.
     * @param fragments - Substrings expected inside that bill row.
     */
    async verifyBillContains(name: string, fragments: string[]) {
        const read = async () => {
            const row = await withText(this.driver, selectors.payment, name);
            const text = (await row.getText()).replace(/\s+/g, ' ');

            return fragments.every((fragment) => text.includes(fragment));
        };

        await verifyShows(this.driver, read, true);
    }

    async verifyNoPayments() {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.payment), []);
    }
}
