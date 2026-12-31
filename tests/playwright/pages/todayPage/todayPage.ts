import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import selectors from './selectors';

type NewTask = { title: string; priority?: 'high' | 'normal' | 'low'; due?: string };
type NewBill = {
    title: string;
    amount: string;
    every?: 'weekly' | 'monthly' | 'yearly';
    category?: string;
    start?: string;
    account?: string;
};

/** Chapter 01 — Today: overview KPIs, recurring bills, due tasks, and today's schedule. */
export class TodayPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/');

    loadSample = () => this.selectors.loadSampleBtn.click();

    finishTask = (title: string) => this.selectors.taskCheckbox(title).click();

    pay = (name: string) => this.selectors.payBill(name).click();

    /**
     * Opens the + Task modal, fills task fields, and submits.
     * @param task - Task details.
     */
    async addTask({ title, priority, due }: NewTask) {
        await this.selectors.openTaskModal.click();
        await this.selectors.taskTitleInput.fill(title);
        if (priority) await this.pickSelect('priority', priority);
        if (due !== undefined) await this.pickDate('taskDue', due);
        await this.selectors.modalSubmit.click();
    }

    /**
     * Opens the + Recurring modal, fills bill fields, and submits.
     * @param bill - Recurring payment details.
     */
    async addBill({ title, amount, every, category, start, account }: NewBill) {
        await this.selectors.openBillModal.click();
        await this.selectors.billTitleInput.fill(title);
        await this.selectors.billAmountInput.fill(amount);
        if (every) await this.pickSelect('every', every);
        if (category) await this.pickSelect('category', category);
        if (start) await this.pickDate('due', start);
        if (account) await this.pickSelectByLabel('billAccount', account);
        await this.selectors.modalSubmit.click();
    }

    deleteTask = (title: string) => this.selectors.deleteTask(title).click();

    deleteBill = (name: string) => this.selectors.deleteBill(name).click();

    async verifyMonth(spent: string, income: string) {
        await expect(this.selectors.spentKpi).toContainText(spent);
        await expect(this.selectors.receivedKpi).toContainText(income);
    }
}
