import appPage from '@support/pages/appPage/appPage';
import signInPage from '@support/pages/signInPage/signInPage';
import signInSelectors from '@support/pages/signInPage/selectors';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';
import { ADMIN } from '../../tests/admin';

/**
 * Makes an account that no other test uses.
 * @returns Name, email and a password that follows every rule.
 */
const newAccount = () => {
    const username = `reader-${Date.now()}-${Cypress._.random(1000)}`.slice(-20);
    return { username, email: `${username}@example.com`, password: 'Passw0rd!' };
};

describe('Sign in and sign up', () => {
    it('Opens the sample book with the account listed on the page', TEST_TAG_SMOKE, () => {
        signInPage.open();
        cy.get(signInSelectors.useDemo).click();
        cy.get(signInSelectors.signIn).click();

        cy.contains('This book belongs to Admin').should('be.visible');
        appPage.turnBook({ open: 'front' });
        signInPage.signOut();
        cy.get(signInSelectors.signInForm).should('exist');
    });

    it('Refuses a wrong password', TEST_TAG_REGRESSION, () => {
        signInPage.open();

        signInPage.signIn({ ...ADMIN, password: 'admin' });

        cy.get(signInSelectors.signInMessage).should('have.text', 'Wrong username or password');
    });

    it('Ticks the password rules off and gives the new account an empty book', TEST_TAG_SMOKE, () => {
        const account = newAccount();
        signInPage.open();

        signInPage.write({ ...account, password: 'Passw0rd' });
        signInPage.checkRules(['length', 'upper', 'lower', 'number', 'match']);
        cy.get(signInSelectors.signUp).should('be.disabled');
        signInPage.write(account);
        signInPage.checkRules(['length', 'upper', 'lower', 'number', 'symbol', 'match']);
        cy.get(signInSelectors.signUp).click();

        cy.contains(`This book belongs to ${account.username}`).should('be.visible');
        appPage.turnBook({ open: 'front' });
        cy.get('[data-test="empty-banner"]').should('contain.text', 'A fresh book.');
        cy.get('[data-test="load-sample"]').should('not.exist');
        cy.get('[data-test="reset-data"]').should('not.exist');
        // A mark and a turned page are kept for this account alone, and show no reset button either.
        cy.get('[data-test="spine-ribbon"]').click();
        appPage.turnBook({ spreads: 1 });
        cy.get('[data-test="reset-data"]').should('not.exist');

        signInPage.signOut();
        signInPage.write({ ...newAccount(), username: account.username });
        cy.get(signInSelectors.signUp).click();
        cy.get(signInSelectors.signUpMessage).should('have.text', 'username: is taken');
        signInPage.signIn(account);
        // The same sitting opens where it was left; shutting the book shows whose it is.
        appPage.turnBook({ close: 'front' });
        cy.contains(`This book belongs to ${account.username}`).should('be.visible');
    });

    it('Signs up on a phone, one page at a time, and keeps a profile of its own', TEST_TAG_REGRESSION, () => {
        const account = newAccount();
        cy.viewport(390, 844);
        signInPage.open();

        cy.get(signInSelectors.newUsername).should('not.be.visible');
        cy.get(signInSelectors.newTab).click();
        signInPage.write(account);
        cy.get(signInSelectors.signUp).click();
        appPage.turnBook({ open: 'front' });
        cy.get('[data-test="reset-data"]').should('not.exist');

        cy.get(signInSelectors.profileTrigger).click();
        cy.get('[data-test="new-profile-btn"]').click();
        cy.get('[data-test="profile-name"]').type('Side book');
        cy.get('[data-test="modal-submit"]').click();
        cy.getCookie(`workspace-${account.username}`).should('have.property', 'value', 'side-book');
    });

    it('Asks to sign in again when the session has ended', TEST_TAG_REGRESSION, () => {
        appPage.visit();
        appPage.turnBook({ open: 'front' });
        cy.intercept('GET', '/api/notes', { statusCode: 401, body: { error: 'Sign in to open your book' } });

        cy.reload();

        cy.get(signInSelectors.signInForm).should('exist');
    });

    it('Says so when the server cannot be asked who is signed in', TEST_TAG_REGRESSION, () => {
        cy.intercept('GET', '/api/auth/me', { statusCode: 500, body: { error: 'Something went wrong' } });

        cy.visit('/');

        cy.get(signInSelectors.problem).should('have.text', 'Something went wrong');
    });

    it('Stays signed in when signing out fails', TEST_TAG_REGRESSION, () => {
        appPage.visit();
        appPage.turnBook({ open: 'front' });
        appPage.checkPage({ part: 'ready' });
        cy.intercept('POST', '/api/auth/logout', { forceNetworkError: true });

        signInPage.signOut();

        cy.get(signInSelectors.profileMenu).should('contain.text', 'Could not sign out. Try again.');
    });

    it('Chooses a colour on a page of the sign-in book, which the book keeps', TEST_TAG_REGRESSION, () => {
        signInPage.open();

        cy.get(signInSelectors.theme).filter(':visible').click();
        cy.get(signInSelectors.themeOption('indigo')).click();

        cy.get('html').should('have.attr', 'data-theme', 'indigo');
        cy.get(signInSelectors.theme).filter(':visible').should('contain.text', 'Indigo');
        cy.get(signInSelectors.themeOption('indigo')).type('{esc}');
        cy.get(signInSelectors.themeOption('indigo')).should('not.exist');
        cy.reload();
        cy.get('html').should('have.attr', 'data-theme', 'indigo');
    });

    it('Signs out from the cover of the shut book, and says so when that fails', TEST_TAG_REGRESSION, () => {
        appPage.visit();
        // Fails for as long as the server is down, however often the browser tries.
        const server = { isDown: true };
        cy.intercept('POST', '/api/auth/logout', (request) => {
            if (server.isDown) request.destroy();
        });

        cy.get(signInSelectors.coverSignOut).click();
        cy.get(signInSelectors.coverSignOut).should('have.text', 'Sign out failed, try again');
        cy.then(() => (server.isDown = false));
        cy.get(signInSelectors.coverSignOut).click();

        cy.get(signInSelectors.signInForm).should('exist');
    });
});
