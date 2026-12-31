import selectors from './selectors';

type AccountForm = { name?: string; type?: 'cash' | 'bank' | 'card' | 'savings'; opening?: string };

type AccountListExpectations = {
    focused?: { action: 'Edit' | 'Delete'; name: string };
    count?: number;
    total?: string;
    accounts?: { name: string; type?: string; balance?: string }[];
    text?: string;
};

type TileExpectations = { count?: number; accounts?: { name: string; balance?: string; icon?: string }[] };

type EditOptions = { isSaved?: boolean; isCancelled?: boolean; opensWith?: AccountForm };

/**
 * Your money accounts and balances shown on the Money page, and the page where they are changed.
 */
class AccountsPage {
    /**
     * Fills the account form and checks that it holds what was given. A field that is left out keeps what it holds.
     * @param config - Field values.
     * @param config.name - Name of the account.
     * @param config.type - Kind of account.
     * @param config.opening - Opening balance as typed.
     * @example accountsPage.configureAccount({ name: 'Cash box', type: 'cash', opening: '250.50' });
     */
    configureAccount(config: AccountForm) {
        if (config.name !== undefined) this.typeOver(selectors.name, config.name);
        if (config.type !== undefined) cy.get(selectors.type).select(config.type);
        if (config.opening !== undefined) this.typeOver(selectors.opening, config.opening);
        this.checkAccountForm(config);
    }

    /**
     * Checks what the account form holds. Only what is given is checked.
     * @param expected - What the fields should hold.
     * @param expected.name - Name of the account.
     * @param expected.type - Kind of account.
     * @param expected.opening - Opening balance.
     * @param expected.isNameFocused - Whether the keyboard is in the name field.
     * @example accountsPage.checkAccountForm({ name: 'Wallet', type: 'bank', opening: '100.00' });
     */
    checkAccountForm({ name, type, opening, isNameFocused }: AccountForm & { isNameFocused?: boolean }) {
        if (name !== undefined) cy.get(selectors.name).should('have.value', name);
        if (type !== undefined) cy.get(selectors.type).should('have.value', type);
        if (opening !== undefined) cy.get(selectors.opening).should('have.value', opening);
        if (isNameFocused) cy.get(selectors.name).should('have.focus');
    }

    /**
     * Fills the form that adds an account, saves it and waits for the emptied form.
     * @param config - The account.
     * @param config.name - Name of the account.
     * @param config.type - Kind of account.
     * @param config.opening - Opening balance as typed.
     * @param options - What to expect.
     * @param options.isSaved - False when the app is expected to refuse it, so the form keeps what was typed.
     * @example accountsPage.addAccount({ name: 'Purse', type: 'cash' });
     */
    addAccount(config: AccountForm, { isSaved = true }: { isSaved?: boolean } = {}) {
        this.configureAccount(config);
        cy.get(selectors.save).click();
        this.checkAccountForm(isSaved ? { name: '' } : config);
    }

    /**
     * Opens an account of the list, changes it and saves it, or leaves it as it was with "Cancel".
     * @param name - Name of the account.
     * @param config - What to change, as addAccount takes it.
     * @param options - How to finish.
     * @param options.isSaved - False when the app is expected to refuse the change.
     * @param options.isCancelled - Presses "Cancel" instead of saving.
     * @param options.opensWith - What else the form should hold when it opens, besides the name.
     * @example accountsPage.editAccount('Wallet', { opening: '-300' });
     */
    editAccount(
        name: string,
        config: AccountForm,
        { isSaved = true, isCancelled = false, opensWith = {} }: EditOptions = {},
    ) {
        cy.get(selectors.action('Edit', name)).click();
        this.checkAccountForm({ ...opensWith, name, isNameFocused: true });
        this.configureAccount(config);
        cy.get(isCancelled ? selectors.cancel : selectors.save).click();
        this.checkAccountForm(isSaved || isCancelled ? { name: '' } : config);
    }

    /**
     * Presses the delete button of an account.
     * @param name - Name of the account.
     * @param options - What to expect.
     * @param options.isDeleted - False for an account that is in use, which the app keeps.
     * @example accountsPage.deleteAccount('Rainy day');
     */
    deleteAccount(name: string, { isDeleted = true }: { isDeleted?: boolean } = {}) {
        cy.get(selectors.action('Delete', name)).click();
        cy.get(selectors.action('Delete', name)).should(isDeleted ? 'not.exist' : 'exist');
    }

    /**
     * Presses a button of the list with the space bar.
     * @param action - What to press.
     * @param name - Name of the account.
     */
    pressByKeyboard(action: 'Edit' | 'Delete', name: string) {
        cy.get(selectors.action(action, name)).focus();
        cy.press(Cypress.Keyboard.Keys.SPACE);
    }

    /**
     * Checks the page where accounts are kept.
     * @param expected - Only what is given is checked.
     * @param expected.count - Number of accounts listed.
     * @param expected.total - Sum of their balances.
     * @param expected.accounts - Name, and the kind and balance shown beside it.
     * @param expected.text - A message on the page.
     * @param expected.focused - Button of an account that has the focus.
     * @example accountsPage.checkAccountList({ count: 1, accounts: [{ name: 'Purse', balance: '₹0.00' }] });
     */
    checkAccountList({ count, total, accounts, text, focused }: AccountListExpectations) {
        if (focused !== undefined) cy.get(selectors.action(focused.action, focused.name)).should('have.focus');
        if (count !== undefined) cy.get(selectors.row).should('have.length', count);
        if (total !== undefined) cy.get(selectors.total).should('have.text', total);
        accounts?.forEach(({ name, type, balance }) => {
            /**
             * Finds the row of the account anew.
             * @returns The row.
             */
            const row = () => cy.get(selectors.action('Edit', name)).parents(selectors.row);

            row().should('contain.text', name);
            if (type !== undefined) row().find(selectors.rowType).should('have.text', type);
            if (balance !== undefined) row().find(selectors.balance).should('have.text', balance);
        });
        if (text !== undefined) cy.get(selectors.card).should('contain.text', text);
    }

    /**
     * Checks the account tiles of Money, each balance on the tile of its own account.
     * @param expected - Only what is given is checked.
     * @param expected.count - Number of tiles.
     * @param expected.accounts - Name of each account, and the balance and emoji on its tile.
     * @example accountsPage.checkAccounts({ count: 1, accounts: [{ name: 'Bank', balance: '₹750.00' }] });
     */
    checkAccounts({ count, accounts }: TileExpectations) {
        if (count !== undefined) cy.get(selectors.tile).should('have.length', count);
        accounts?.forEach(({ name, balance, icon }) => {
            const title = new RegExp(` ${Cypress._.escapeRegExp(name)}$`);
            /**
             * Finds the tile of the account anew.
             * @returns The tile.
             */
            const tile = () => cy.contains(`${selectors.tile} p`, title).parents(selectors.tile);

            tile().should('have.length', 1);
            if (icon !== undefined) tile().find(selectors.tileTitle).should('have.text', `${icon} ${name}`);
            if (balance !== undefined) tile().find(selectors.tileBalance).should('have.text', balance);
        });
    }

    /**
     * Types over what a field holds.
     * @param selector - The field.
     * @param value - What to type.
     */
    private typeOver(selector: string, value: string) {
        cy.get(selector).clear();
        if (value) cy.get(selector).type(value);
    }
}

export default new AccountsPage();
