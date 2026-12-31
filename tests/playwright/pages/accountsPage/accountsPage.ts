import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import selectors from './selectors';

/** Feature POM — Money account tiles and inline custom account creation inside BookModal. */
export class AccountsPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/money');

    /**
     * Selects the inline custom account option inside an open transaction modal and enters the name/icon.
     * @param name - New account name.
     * @param icon - Optional emoji icon to pick.
     */
    async fillCustomAccount(name: string, icon?: string) {
        await this.pickSelect('account', '__custom_acc__');
        if (icon) await this.selectors.accountIcon(icon).click();
        await this.selectors.customAccountName.fill(name);
    }

    /**
     * Selects the inline custom destination account option inside an open transfer modal and enters the name/icon.
     * @param name - New destination account name.
     * @param icon - Optional emoji icon to pick.
     */
    async fillCustomToAccount(name: string, icon?: string) {
        await this.pickSelect('toAccount', '__custom_acc__');
        if (icon) await this.selectors.toAccountIcon(icon).click();
        await this.selectors.customToAccountName.fill(name);
    }

    async verifyBalance(name: string, balance: string) {
        await expect(this.selectors.tile(name)).toContainText(balance);
    }

    async verifyCount(count: number) {
        await expect(this.selectors.tiles).toHaveCount(count);
    }
}
