import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import selectors from './selectors';

const MONTHS_LONG = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
];

type NewTransaction = {
    kind?: 'expense' | 'income' | 'transfer';
    amount: string;
    account?: string;
    customAccount?: string;
    toAccount?: string;
    customToAccount?: string;
    category?: string;
    date?: string;
    note?: string;
};

/** Chapter 05 — Money: accounts grid, month/type/category filters, and transaction ledger. */
export class MoneyPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/money');

    /**
     * Switches the Money ledger to the target month label (e.g. 'May 2026').
     * @param targetLabel - Month heading formatted as 'Month YYYY'.
     */
    async chooseMonth(targetLabel: string) {
        const [tMonthName, tYearStr] = targetLabel.split(' ');
        const targetIndex = Number(tYearStr) * 12 + MONTHS_LONG.indexOf(tMonthName);

        for (let step = 0; step < 36; step += 1) {
            const current = (await this.selectors.monthLabel.textContent())?.trim() ?? '';
            if (current === targetLabel) return;
            if (current === 'All Months') {
                await this.selectors.monthCurrent.click();
                continue;
            }
            const [cMonthName, cYearStr] = current.split(' ');
            const curIndex = Number(cYearStr) * 12 + MONTHS_LONG.indexOf(cMonthName);
            if (curIndex < targetIndex) await this.selectors.monthNext.click();
            else await this.selectors.monthPrev.click();
        }
        await expect(this.selectors.monthLabel).toHaveText(targetLabel);
    }

    async pickFilterType(kind: 'all' | 'expense' | 'income' | 'transfer') {
        await this.selectors.filterTypeBtn.click();
        await this.selectors.filterTypeOption(kind).click();
    }

    async pickFilterCategory(category: string) {
        await this.selectors.filterCategoryBtn.click();
        await this.selectors.filterCategoryOption(category).click();
    }

    /**
     * Opens + Transaction modal, fills fields, and submits.
     * @param tx - Transaction details.
     */
    async addTransaction({
        kind = 'expense',
        amount,
        account,
        customAccount,
        toAccount,
        customToAccount,
        category,
        date,
        note = '',
    }: NewTransaction) {
        await this.selectors.newTxBtn.click();
        if (kind !== 'expense') await this.pickSelect('kind', kind);
        await this.selectors.txAmountInput.fill(amount);
        if (customAccount) {
            await this.pickSelect('account', '__custom_acc__');
            await this.selectors.customAccountName.fill(customAccount);
        } else if (account) {
            await this.pickSelectByLabel('account', account);
        }
        if (kind === 'transfer') {
            if (customToAccount) {
                await this.pickSelect('toAccount', '__custom_acc__');
                await this.selectors.customToAccountName.fill(customToAccount);
            } else if (toAccount) {
                await this.pickSelectByLabel('toAccount', toAccount);
            }
        }
        if (category) await this.pickSelect('category', category);
        if (date) await this.pickDate('date', date);
        if (note) await this.selectors.txNoteInput.fill(note);
        await this.selectors.modalSubmit.click();
    }

    deleteTransaction = (noteOrCat: string) => this.selectors.deleteTx(noteOrCat).click();

    async verifyAmount(noteOrCat: string, amount: string) {
        await expect(this.selectors.ledgerRow(noteOrCat)).toContainText(amount);
    }

    async verifyAccountBalance(name: string, balance: string) {
        await expect(this.selectors.accountTile(name)).toContainText(balance);
    }
}
