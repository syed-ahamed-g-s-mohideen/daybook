import { expect, type Page } from '@playwright/test';
import selectors from './selectors';

/**
 * What a new account is made from.
 */
export type NewAccount = { username: string; email: string; password: string; confirm?: string };

/**
 * Page object of the book that signs people in and up.
 */
export class SignInPage {
    readonly selectors;

    /**
     * Takes the page it works on.
     * @param page - The page.
     */
    constructor(private readonly page: Page) {
        this.selectors = selectors(page);
    }

    /**
     * Opens the app, which shows the sign-in book to someone without a session.
     */
    async open() {
        await this.page.goto('./');
        await expect(this.selectors.signIn).toBeVisible();
    }

    /**
     * Writes the account that is listed on the page and signs in with it.
     */
    async signInAsAdmin() {
        await this.selectors.useDemo.click();
        await this.selectors.signIn.click();
        await expect(this.selectors.frontCover).toBeVisible();
    }

    /**
     * Writes the sign-up page.
     * @param account - What to write.
     * @param account.username - Name.
     * @param account.email - Address.
     * @param account.password - Password.
     * @param account.confirm - The password again, the same unless given.
     */
    async write({ username, email, password, confirm = password }: NewAccount) {
        // A phone shows one page at a time, and this one is behind its tab.
        if (!(await this.selectors.newUsername.isVisible())) await this.selectors.newTab.click();
        await this.selectors.newUsername.fill(username);
        await this.selectors.newEmail.fill(email);
        await this.selectors.newPassword.fill(password);
        await this.selectors.confirm.fill(confirm);
    }

    /**
     * Checks which password rules are ticked.
     * @param met - The rules that are; every other one is not.
     */
    async checkRules(met: string[]) {
        for (const id of ['length', 'upper', 'lower', 'number', 'symbol', 'match']) {
            await expect(this.selectors.rule(id)).toHaveAttribute('data-met', String(met.includes(id)));
            await expect(this.selectors.rule(id)).toContainText(met.includes(id) ? '✓' : '✗');
        }
    }

    /**
     * Signs out from the cover of the shut book, or from the menu of the open one.
     */
    async signOut() {
        const { coverSignOut, profileTrigger } = this.selectors;

        // A page that is still loading shows neither, and would be taken for an open book.
        await expect(coverSignOut.or(profileTrigger).first()).toBeVisible();
        if (await coverSignOut.isVisible()) {
            await coverSignOut.click();
        } else {
            await profileTrigger.click();
            await this.selectors.signOut.click();
        }
        await expect(this.selectors.signIn).toBeVisible();
    }
}
