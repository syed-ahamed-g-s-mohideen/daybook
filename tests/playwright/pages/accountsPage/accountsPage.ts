import { expect, type Page } from '@playwright/test';
import selectors from './selectors';

/** Where the money is kept. */
export class AccountsPage {
    readonly selectors: ReturnType<typeof selectors>;

    constructor(private readonly page: Page) {
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/money/accounts');

    /**
     * @param name - Account name.
     * @param type - cash, bank, card or savings.
     * @param opening - Opening balance as typed.
     */
    async add(name: string, type: string, opening: string) {
        await this.selectors.nameInput.fill(name);
        await this.selectors.typeSelect.selectOption(type);
        await this.selectors.openingInput.fill(opening);
        await this.selectors.addButton.click();
    }

    deleteAccount = (name: string) => this.selectors.deleteButton(name).click();

    /**
     * @param name - Account to read.
     * @param balance - Text of its balance.
     */
    async verifyBalance(name: string, balance: string) {
        await expect(this.selectors.balance(name)).toHaveText(balance);
    }
}
