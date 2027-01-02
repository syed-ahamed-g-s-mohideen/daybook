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
        signInPage.keepCode();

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
        cy.get(signInSelectors.newTab).should('not.exist');
        signInPage.keepCode();
        appPage.turnBook({ open: 'front' });
        cy.get('[data-test="reset-data"]').should('not.exist');

        cy.get(signInSelectors.profileTrigger).click();
        cy.get('[data-test="new-profile-btn"]').click();
        cy.get('[data-test="profile-name"]').type('Side book');
        cy.get('[data-test="modal-submit"]').click();
        cy.getCookie(`workspace-${account.username}`).should('have.property', 'value', 'side-book');
    });

    it('Ticks the rule of the username off before the book can be made', TEST_TAG_REGRESSION, () => {
        const account = newAccount();
        signInPage.open();

        signInPage.write({ ...account, username: 'a b' });
        cy.get(signInSelectors.rule('username')).should('have.attr', 'data-met', 'false');
        cy.get(signInSelectors.rule('username')).should('contain.text', '3 to 20 letters, numbers, - or _');
        cy.get(signInSelectors.signUp).should('be.disabled');

        signInPage.write(account);
        cy.get(signInSelectors.rule('username')).should('have.attr', 'data-met', 'true');
        cy.get(signInSelectors.signUp).should('be.enabled');
    });

    it('Sets a new password with the recovery code once the old one is forgotten', TEST_TAG_SMOKE, () => {
        const account = newAccount();
        const password = 'An0ther-one';
        signInPage.open();
        signInPage.write(account);
        cy.get(signInSelectors.signUp).click();
        signInPage.keepCode().then((code) => {
            signInPage.signOutFromCover();
            cy.get(signInSelectors.forgotten).click();
            cy.focused().should('have.attr', 'name', 'username');
            signInPage.reset({ username: account.username, code: '0000-0000-0000-0000', password });
            cy.get(signInSelectors.resetMessage).should('have.text', 'Wrong username or recovery code');

            signInPage.reset({ username: account.username, code: code.toLowerCase(), password });
            // The old code is used up, so the book comes with another.
            cy.get(signInSelectors.recoveryCode).should('not.have.text', code);
        });
        signInPage.keepCode();
        cy.contains(`This book belongs to ${account.username}`).should('be.visible');

        signInPage.signOutFromCover();
        signInPage.signIn(account);
        cy.get(signInSelectors.signInMessage).should('have.text', 'Wrong username or password');
        signInPage.signIn({ ...account, password });
        cy.contains(`This book belongs to ${account.username}`).should('be.visible');
    });

    it('Goes back to signing in from the page for a forgotten password', TEST_TAG_REGRESSION, () => {
        signInPage.open();
        cy.get(signInSelectors.forgotten).click();
        cy.get(signInSelectors.reset).should('be.disabled');

        cy.get(signInSelectors.resetBack).click();

        cy.get(signInSelectors.signInForm).should('be.visible');
        cy.focused().should('have.attr', 'name', 'username');
    });

    it('Makes anyone wait after five wrong passwords, and says how long', TEST_TAG_REGRESSION, () => {
        const account = newAccount();
        signInPage.open();
        for (let time = 1; time <= 5; time += 1) {
            cy.intercept('POST', '/api/auth/login').as(`try${time}`);
            signInPage.signIn({ ...account, password: `wrong-${time}` });
            cy.wait(`@try${time}`).its('response.statusCode').should('equal', 401);
        }

        signInPage.signIn(account);

        cy.get(signInSelectors.signInMessage).should('have.text', 'Too many wrong tries. Try again in a minute.');
        // The sample book stays open to everyone.
        cy.get(signInSelectors.useDemo).click();
        cy.get(signInSelectors.signIn).click();
        cy.contains('This book belongs to Admin').should('be.visible');
    });

    it('Copies the recovery code, and keeps it on the page until the server knows', TEST_TAG_REGRESSION, () => {
        signInPage.open();
        signInPage.write(newAccount());
        cy.get(signInSelectors.signUp).click();
        cy.get(signInSelectors.signInForm).should('not.exist');
        cy.window().then((page) => {
            cy.stub(page.navigator.clipboard, 'writeText').as('copy').onFirstCall().rejects().resolves();
        });

        cy.get(signInSelectors.copyCode).click();
        cy.get(signInSelectors.copyStatus).should('contain.text', 'Write it down instead.');
        cy.get(signInSelectors.copyCode).click();
        cy.get(signInSelectors.copyStatus).should('contain.text', 'Copied.');
        cy.get(signInSelectors.recoveryCode)
            .invoke('text')
            .then((code) => cy.get('@copy').should('have.been.calledWith', code));

        cy.intercept(
            { method: 'POST', url: '/api/auth/recovery/kept', times: 1 },
            { statusCode: 500, body: { error: 'Something went wrong' } },
        );
        cy.get(signInSelectors.recoveryKept).click();
        cy.get(signInSelectors.recoveryMessage).should('have.text', 'Something went wrong');
        signInPage.keepCode();
        cy.contains('This book belongs to').should('be.visible');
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
