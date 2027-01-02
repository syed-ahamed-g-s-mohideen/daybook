import { randomUUID } from 'node:crypto';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import { SignInPage } from '@pw/pages/signInPage/signInPage';
import { expect, test } from '@pw/fixtures/test';

// No session: these start at the sign-in book.
test.use({ storageState: { cookies: [], origins: [] } });

/**
 * Makes an account that no other test uses.
 * @returns Name, email and a password that follows every rule.
 */
const newAccount = () => {
    const name = `reader-${randomUUID().slice(0, 8)}`;
    return { username: name, email: `${name}@example.com`, password: 'Passw0rd!' };
};

// Test Description: the account listed on the page opens the book with the sample data.
test('the listed account opens the sample book', { tag: '@smoke' }, async ({ page }) => {
    const signIn = new SignInPage(page);
    await signIn.open();
    await expect(page.getByTestId('demo-account')).toContainText('Username Admin · Password Admin');

    await signIn.signInAsAdmin();

    await expect(page.getByText('This book belongs to Admin')).toBeVisible();
    await signIn.signOut();
});

// Test Description: a wrong password is refused, and nothing opens.
test('a wrong password is refused', { tag: '@regression' }, async ({ page }) => {
    const signIn = new SignInPage(page);
    await signIn.open();

    await signIn.selectors.username.fill('Admin');
    await signIn.selectors.password.fill('admin');
    await signIn.selectors.signIn.click();

    await expect(signIn.selectors.signInMessage).toHaveText('Wrong username or password');
    await expect(signIn.selectors.frontCover).toBeHidden();
});

// Test Description: each rule is ticked as the password comes to follow it, and only then can the book be made.
test('the password rules are ticked off as they are met', { tag: '@regression' }, async ({ page }) => {
    const signIn = new SignInPage(page);
    await signIn.open();
    const account = newAccount();

    await signIn.write({ ...account, password: 'pass', confirm: '' });
    await signIn.checkRules(['lower']);
    await expect(signIn.selectors.signUp).toBeDisabled();

    await signIn.write({ ...account, password: 'Passw0rd', confirm: 'Passw0rd' });
    await signIn.checkRules(['length', 'upper', 'lower', 'number', 'match']);
    await expect(signIn.selectors.signUp).toBeDisabled();

    await signIn.write(account);
    await signIn.checkRules(['length', 'upper', 'lower', 'number', 'symbol', 'match']);
    await expect(signIn.selectors.signUp).toBeEnabled();
});

// Test Description: a new account has a clean book of its own, without the reset button or the sample.
test('a new account starts with an empty book', { tag: '@smoke' }, async ({ page }) => {
    const signIn = new SignInPage(page);
    const account = newAccount();
    await signIn.open();

    await signIn.write(account);
    await signIn.selectors.signUp.click();
    await expect(page.getByText(`This book belongs to ${account.username}`)).toBeVisible();
    const book = new BookShell(page);
    await book.turnBook({ open: 'front' });

    await expect(page.getByTestId('empty-banner')).toContainText('A fresh book.');
    await expect(page.getByTestId('load-sample')).toHaveCount(0);
    await expect(page.getByTestId('reset-data')).toHaveCount(0);

    await signIn.signOut();
    await signIn.write({ ...newAccount(), username: account.username });
    await signIn.selectors.signUp.click();
    await expect(signIn.selectors.signUpMessage).toHaveText('username: is taken');
});
