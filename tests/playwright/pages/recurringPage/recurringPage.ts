import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import selectors from './selectors';

type BillSource = 'today' | 'dashboard' | 'money';

type NewBill = {
    title: string;
    amount: string;
    every?: 'weekly' | 'monthly' | 'yearly';
    category?: string;
    customCategory?: string;
    start?: string;
    account?: string;
};

type BillUpdates = {
    title?: string;
    amount?: string;
    every?: 'weekly' | 'monthly' | 'yearly';
    category?: string;
    start?: string;
    account?: string;
};

/** Feature POM — Recurring bill modal and Today / Dashboard / Money bill actions. */
export class RecurringPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/');

    /**
     * Opens the + Recurring modal from the specified chapter trigger button.
     * @param source - Chapter currently displayed ('today', 'dashboard', or 'money').
     */
    async openNewModal(source: BillSource = 'today') {
        if (source === 'dashboard') await this.selectors.dashboardNewBtn.click();
        else if (source === 'money') await this.selectors.moneyNewBtn.click();
        else await this.selectors.todayNewBtn.click();
    }

    /**
     * Opens the + Recurring modal, fills bill fields, and submits.
     * @param bill - Recurring payment details.
     * @param source - Chapter whose + Recurring button to click.
     */
    async add(
        { title, amount, every, category, customCategory, start, account }: NewBill,
        source: BillSource = 'today',
    ) {
        await this.openNewModal(source);
        await this.selectors.titleInput.fill(title);
        await this.selectors.amountInput.fill(amount);
        if (every) await this.pickSelect('every', every);
        if (customCategory) {
            await this.pickSelect('category', '__custom__');
            await this.selectors.customCategoryName.fill(customCategory);
        } else if (category) {
            await this.pickSelect('category', category);
        }
        if (start) await this.pickDate('due', start);
        if (account) await this.pickSelectByLabel('billAccount', account);
        await this.selectors.modalSubmit.click();
    }

    /**
     * Opens the Edit modal for an existing recurring bill, updates given fields, and submits.
     * @param name - Current bill name identifying the row.
     * @param updates - New field values to apply.
     */
    async edit(name: string, { title, amount, every, category, start, account }: BillUpdates) {
        await this.selectors.editButton(name).click();
        if (title !== undefined) await this.selectors.titleInput.fill(title);
        if (amount !== undefined) await this.selectors.amountInput.fill(amount);
        if (every) await this.pickSelect('every', every);
        if (category) await this.pickSelect('category', category);
        if (start) await this.pickDate('due', start);
        if (account) await this.pickSelectByLabel('billAccount', account);
        await this.selectors.modalSubmit.click();
    }

    pay = (name: string) => this.selectors.payButton(name).click();

    deleteBill = (name: string) => this.selectors.deleteButton(name).click();

    async verifyDue(name: string, date: string) {
        await expect(this.selectors.row(name)).toContainText(`Due ${date}`);
    }

    async verifyPaid(name: string, date: string) {
        await this.verifyDue(name, date);
        await expect(this.selectors.stampPaid(name)).toHaveText('PAID ✓');
    }

    async verifySchedule(name: string, schedule: string) {
        await expect(this.selectors.row(name)).toContainText(schedule);
    }

    async verifyAmount(name: string, amount: string) {
        await expect(this.selectors.row(name)).toContainText(amount);
    }

    async verifyAbsent(name: string) {
        await expect(this.selectors.row(name)).toHaveCount(0);
    }
}
