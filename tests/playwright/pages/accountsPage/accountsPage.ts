import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import selectors from './selectors';

type AccountForm = { name?: string; type?: 'cash' | 'bank' | 'card' | 'savings'; opening?: string };

type AccountListExpectations = {
    count?: number;
    total?: string;
    accounts?: { name: string; type?: string; balance?: string }[];
    text?: string;
};

type TileExpectations = { count?: number; accounts?: { name: string; balance?: string; icon?: string }[] };

type EditOptions = { isSaved?: boolean; isCancelled?: boolean; opensWith?: AccountForm };

/**
 * Page object of the accounts.
 */
export class AccountsPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    /**
     * Binds the accounts page to a browser page.
     * @param page - Page that shows the book.
     */
    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    /**
     * Fills the account form and checks it.
     * @param config - Field values.
     * @param config.name - Name of the account.
     * @param config.type - Kind of account.
     * @param config.opening - Opening balance as typed.
     * @example await accounts.configureAccount({ name: 'Cash box', type: 'cash', opening: '250.50' });
     */
    async configureAccount(config: AccountForm) {
        if (config.name !== undefined) await this.selectors.name.fill(config.name);
        if (config.type !== undefined) await this.selectors.type.selectOption(config.type);
        if (config.opening !== undefined) await this.selectors.opening.fill(config.opening);
        await this.checkAccountForm(config);
    }

    /**
     * Checks what the account form holds. Only what is given is checked.
     * @param expected - What the fields should hold.
     * @param expected.name - Name of the account.
     * @param expected.type - Kind of account.
     * @param expected.opening - Opening balance.
     * @param expected.isNameFocused - Whether the keyboard is in the name field.
     * @example await accounts.checkAccountForm({ name: 'Wallet', type: 'bank', opening: '100.00' });
     */
    async checkAccountForm({ name, type, opening, isNameFocused }: AccountForm & { isNameFocused?: boolean }) {
        // A saved change closes the form that was written on, before an empty one is looked for.
        if (name === '') await expect(this.selectors.cancel).toBeHidden();
        if (name !== undefined) await this.reveal(this.selectors.name);
        if (name !== undefined) await expect(this.selectors.name).toHaveValue(name);
        if (type !== undefined) await expect(this.selectors.type).toHaveValue(type);
        if (opening !== undefined) await expect(this.selectors.opening).toHaveValue(opening);
        if (isNameFocused) await expect(this.selectors.name).toBeFocused();
    }

    /**
     * Fills the form that adds an account, saves it and waits for the emptied form.
     * @param config - The account.
     * @param config.name - Name of the account.
     * @param config.type - Kind of account.
     * @param config.opening - Opening balance as typed.
     * @param options - What to expect.
     * @param options.isSaved - False when a refusal is expected.
     * @example await accountsPage.addAccount({ name: 'Purse', type: 'cash' });
     */
    async addAccount(config: AccountForm, { isSaved = true }: { isSaved?: boolean } = {}) {
        await this.reveal(this.selectors.name);
        await this.configureAccount(config);
        await this.selectors.save.click();
        // A page of the notebook turns to the new account; the form is looked for only once it has.
        if (isSaved && config.name) await expect(this.selectors.action('Delete', config.name).first()).toBeVisible();
        await this.checkAccountForm(isSaved ? { name: '' } : config);
    }

    /**
     * Edits an account, saving or cancelling.
     * @param name - Name of the account.
     * @param config - What to change, as addAccount takes it.
     * @param options - How to finish.
     * @param options.isSaved - False when the app is expected to refuse the change.
     * @param options.isCancelled - Presses "Cancel" instead of saving.
     * @param options.opensWith - Other fields expected on opening.
     * @example await accountsPage.editAccount('Wallet', { opening: '-300' });
     */
    async editAccount(
        name: string,
        config: AccountForm,
        { isSaved = true, isCancelled = false, opensWith = {} }: EditOptions = {},
    ) {
        await this.reveal(this.selectors.action('Edit', name));
        await this.selectors.action('Edit', name).click();
        await this.checkAccountForm({ ...opensWith, name, isNameFocused: true });
        await this.configureAccount(config);
        await (isCancelled ? this.selectors.cancel : this.selectors.save).click();
        await this.checkAccountForm(isSaved || isCancelled ? { name: '' } : config);
    }

    /**
     * Presses the delete button of an account.
     * @param name - Name of the account.
     * @param options - What to expect.
     * @param options.isDeleted - False for an account in use.
     */
    async deleteAccount(name: string, { isDeleted = true }: { isDeleted?: boolean } = {}) {
        await this.reveal(this.selectors.action('Delete', name));
        await this.selectors.action('Delete', name).click();
        await expect(this.selectors.action('Delete', name)).toHaveCount(isDeleted ? 0 : 1);
    }

    /**
     * Checks the page where accounts are kept.
     * @param expected - Only what is given is checked.
     * @param expected.count - Number of accounts listed.
     * @param expected.total - Sum of their balances.
     * @param expected.accounts - Name, and the kind and balance shown beside it.
     * @param expected.text - A message on the page.
     * @example await accounts.checkAccountList({ count: 1, accounts: [{ name: 'Purse', balance: '₹0.00' }] });
     */
    async checkAccountList({ count, total, accounts, text }: AccountListExpectations) {
        await this.reveal(this.selectors.card);
        if (count !== undefined) await expect(this.selectors.rows).toHaveCount(count);
        if (total !== undefined) await expect(this.selectors.total).toHaveText(total);
        for (const { name, type, balance } of accounts ?? []) {
            const row = this.selectors.row(name);

            await expect(row).toContainText(name);
            if (type !== undefined) await expect(row.locator(this.selectors.rowType)).toHaveText(type);
            if (balance !== undefined) await expect(row.locator(this.selectors.rowBalance)).toHaveText(balance);
        }
        if (text !== undefined) await expect(this.selectors.card).toContainText(text);
    }

    /**
     * Checks the account tiles of Money, each balance on the tile of its own account.
     * @param expected - Only what is given is checked.
     * @param expected.count - Number of tiles.
     * @param expected.accounts - Name, balance and emoji of each tile.
     * @example await accounts.checkAccounts({ count: 1, accounts: [{ name: 'Bank', balance: '₹750.00' }] });
     */
    async checkAccounts({ count, accounts }: TileExpectations) {
        await this.reveal(this.selectors.tiles);
        if (count !== undefined) await expect(this.selectors.tiles).toHaveCount(count);
        for (const { name, balance, icon } of accounts ?? []) {
            const tile = this.selectors.tile(name);

            await expect(tile).toHaveCount(1);
            if (icon !== undefined) {
                await expect(tile.locator(this.selectors.tileTitle)).toHaveText(`${icon} ${name}`);
            }
            if (balance !== undefined) {
                await expect(tile.locator(this.selectors.tileBalance)).toHaveText(balance);
            }
        }
    }
}
