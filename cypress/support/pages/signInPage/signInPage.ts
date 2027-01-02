import selectors from './selectors';

type SignIn = { username: string; password: string };
type NewAccount = SignIn & { email: string; confirm?: string };

/**
 * Page object of the book that signs people in and up.
 */
class SignInPage {
    /**
     * Opens the app without a session, which shows the sign-in book.
     */
    open() {
        cy.clearCookies();
        cy.visit('/');
        cy.get(selectors.signInForm).should('exist');
    }

    /**
     * Writes the sign-in page and sends it.
     * @param account - Name and password.
     */
    signIn(account: SignIn) {
        cy.get(selectors.username).clear();
        cy.get(selectors.username).type(account.username);
        cy.get(selectors.password).clear();
        cy.get(selectors.password).type(account.password);
        cy.get(selectors.signIn).click();
    }

    /**
     * Writes the sign-up page.
     * @param account - What to write.
     */
    write(account: NewAccount) {
        const lines = [
            [selectors.newUsername, account.username],
            [selectors.newEmail, account.email],
            [selectors.newPassword, account.password],
            [selectors.confirm, account.confirm ?? account.password],
        ];
        for (const [line, text] of lines) {
            cy.get(line).clear();
            cy.get(line).type(text);
        }
    }

    /**
     * Says that the recovery code is written down, which opens the book.
     * @returns The code.
     */
    keepCode() {
        return cy
            .get(selectors.recoveryCode)
            .invoke('text')
            .should('match', /^(\w{4}-){3}\w{4}$/)
            .then((code) => {
                cy.get(selectors.recoveryKept).click();
                cy.get(selectors.recoveryCode).should('not.exist');
                return cy.wrap(code, { log: false });
            });
    }

    /**
     * Writes the page for a forgotten password and sends it.
     * @param account - Name, code and the new password.
     */
    reset(account: SignIn & { code: string }) {
        const { username, code, password } = account;
        const lines = [
            [selectors.resetUsername, username],
            [selectors.resetCode, code],
            [selectors.resetPassword, password],
            [selectors.resetConfirm, password],
        ];
        for (const [line, text] of lines) {
            cy.get(line).clear();
            cy.get(line).type(text);
        }
        cy.get(selectors.reset).click();
    }

    /**
     * Checks which password rules are ticked.
     * @param met - The rules that are; every other one is not.
     */
    checkRules(met: string[]) {
        for (const id of ['length', 'upper', 'lower', 'number', 'symbol', 'match']) {
            cy.get(selectors.rule(id))
                .should('have.attr', 'data-met', String(met.includes(id)))
                .and('contain.text', met.includes(id) ? '✓' : '✗');
        }
    }

    /**
     * Presses "Sign out" on the cover of the shut book.
     */
    signOutFromCover() {
        cy.get(selectors.coverSignOut).click();
        cy.get(selectors.signInForm).should('exist');
    }

    /**
     * Presses "Sign out" in the menu of the book.
     */
    signOut() {
        cy.get(selectors.profileTrigger).click();
        cy.get(selectors.signOut).click();
    }
}

export default new SignInPage();
