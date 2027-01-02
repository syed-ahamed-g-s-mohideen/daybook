import { randomUUID } from 'node:crypto';
import { JournalPage } from '@pw/pages/journalPage/journalPage';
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

// Test Description: a window left open by one person neither shows nor writes in the book of the next one.
test('a window of one account stays out of the book of the next', { tag: '@regression' }, async ({ page, context }) => {
    const [first, second] = [newAccount(), newAccount()];
    const signIn = new SignInPage(page);
    await signIn.open();
    await signIn.write(first);
    await signIn.selectors.signUp.click();
    const left = new JournalPage(page);
    await new BookShell(page).turnBook({ open: 'front' });
    await left.visit('/journal');

    const other = await context.newPage();
    const nextSignIn = new SignInPage(other);
    await other.goto('./');
    await nextSignIn.signOut();
    await nextSignIn.write(second);
    await nextSignIn.selectors.signUp.click();
    await expect(other.getByText(`This book belongs to ${second.username}`)).toBeVisible();

    await left.configureJournal({ text: 'Only for the first' });
    await expect(signIn.selectors.signIn).toBeVisible();

    // The next one signs in here too, and finds an empty day.
    await signIn.selectors.username.fill(second.username);
    await signIn.selectors.password.fill(second.password);
    await signIn.selectors.signIn.click();
    await left.visit('/journal');
    await left.checkJournal({ text: '' });
});
