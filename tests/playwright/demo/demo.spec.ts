import { AccountsPage } from '@pw/pages/accountsPage/accountsPage';
import { JournalPage } from '@pw/pages/journalPage/journalPage';
import { NotesPage } from '@pw/pages/notesPage/notesPage';
import { SignInPage } from '@pw/pages/signInPage/signInPage';
import { TasksPage } from '@pw/pages/tasksPage/tasksPage';
import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { TransactionsPage } from '@pw/pages/transactionsPage/transactionsPage';
import { expect, test } from '@pw/fixtures/test';
import { SAMPLE, sampleTotals } from '../../sample';
import { TODAY } from '@pw/utils/testData';

// No server: each test is a first visit, which shows sample data.
test.use({ storageState: { cookies: [], origins: [] } });

let apiRequests: string[];

test.beforeEach(async ({ page }) => {
    apiRequests = [];
    page.on('request', (request) => {
        if (new URL(request.url()).pathname.startsWith('/api')) apiRequests.push(request.url());
    });
    // The demo keeps its accounts in the browser, so each first visit signs in on the page.
    const signIn = new SignInPage(page);
    await signIn.open();
    await signIn.signInAsAdmin();
});

test.afterEach(() => {
    expect(apiRequests, 'requests sent to a server').toEqual([]);
});

// Test Description: someone who has never opened the demo sees it filled with sample data.
test('a first visit shows the sample data', { tag: '@smoke' }, async ({ page }) => {
    const today = new TodayPage(page);

    await today.visit();

    await today.checkSection('tasks', { text: SAMPLE.task });
    await today.checkToday(sampleTotals());
    await today.checkToday({ isEmpty: false });
});

// Test Description: what a visitor saved before is shown as it was, with no sample mixed in.
test('leaves saved data alone', { tag: '@regression' }, async ({ page }) => {
    // The first visit writes its book after signing in, which must be over before it is taken away.
    const today = new TodayPage(page);
    await today.visit();
    await today.checkSection('tasks', { text: SAMPLE.task });
    // What an earlier version left in localStorage, on a device whose database has no book yet.
    await page.evaluate(async () => {
        const notes = [{ id: 'mine', title: 'My own note', body: '', pinned: false }];
        const opening = indexedDB.open('daybook');
        await new Promise((resolve) => opening.addEventListener('success', resolve));
        const database = opening.result;

        await new Promise((resolve) => {
            const removal = database.transaction('data', 'readwrite');
            removal.objectStore('data').delete('daybook:default');
            removal.oncomplete = resolve;
        });
        database.close();
        localStorage.setItem('daybook:default', JSON.stringify({ notes }));
    });
    await page.reload();
    const notes = new NotesPage(page);

    await notes.visit('/notes');

    await notes.checkZone('all', { titles: ['My own note'] });
});

// Test Description: a task added in the demo is still there after a reload.
test('keeps a task after a reload', { tag: '@smoke' }, async ({ page }) => {
    const today = new TodayPage(page);
    const tasks = new TasksPage(page);
    await today.visit();

    await tasks.addTask({ title: 'Try the demo' });
    await tasks.checkTask('Try the demo', { done: false, priority: 'Normal', due: `Due ${TODAY}` });
    await page.reload();

    await tasks.checkTask('Try the demo', { done: false, priority: 'Normal', due: `Due ${TODAY}` });
});

// Test Description: words written in the demo are saved in the browser and are there after a reload.
test('keeps a journal entry after a reload', { tag: '@regression' }, async ({ page }) => {
    const journal = new JournalPage(page);
    await journal.visit('/journal');

    await journal.configureJournal({ mood: 'great', text: 'Kept without a server.' });
    await journal.checkJournal({ status: 'Saved' });
    await page.reload();

    await journal.checkJournal({ text: 'Kept without a server.', mood: 'great' });
});

// Test Description: two windows saving notes at the same moment do not undo each other.
test('keeps what two windows add at once', { tag: '@regression' }, async ({ page, context }) => {
    const first = new NotesPage(page);
    const second = new NotesPage(await context.newPage());
    await first.visit('/notes');
    await second.visit('/notes');
    await second.checkNote(SAMPLE.note, {});

    await Promise.all([
        (async () => {
            for (let i = 0; i < 10; i += 1) await first.addNote({ title: `Left ${i}`, body: '' });
        })(),
        (async () => {
            for (let i = 0; i < 10; i += 1) await second.addNote({ title: `Right ${i}`, body: '' });
        })(),
    ]);
    // Reloading before the form closes would cut off the save.
    await first.modal.checkDialog({ isOpen: false });
    await second.modal.checkDialog({ isOpen: false });
    await page.reload();

    for (const side of ['Left ', 'Right ']) {
        await first.configureNotes({ search: side });
        await expect(first.selectors.allNotesHeading).toHaveText('All Notes (10)');
    }
});

// Test Description: once the demo is open it needs no network.
test('keeps working without a network', { tag: '@regression' }, async ({ page, context }) => {
    const today = new TodayPage(page);
    const tasks = new TasksPage(page);
    await today.visit();
    await tasks.checkTask(SAMPLE.task, {});
    await context.setOffline(true);

    await tasks.addTask({ title: 'Added offline' });

    await tasks.checkTask('Added offline', {});
});

// Test Description: the currency works without a server and is kept across reloads.
test('keeps the chosen currency', { tag: '@regression' }, async ({ page }) => {
    const today = new TodayPage(page);
    await today.visit();
    await today.checkToday(sampleTotals());

    await today.configureSettings({ currency: 'EUR' });
    await today.checkToday(sampleTotals({ sign: '€' })); // it shows once it is saved
    await page.reload();

    await today.checkToday(sampleTotals({ sign: '€' }));
});

// Test Description: balances are calculated in the page and kept after a reload.
test('keeps money records', { tag: '@regression' }, async ({ page }) => {
    const money = new TransactionsPage(page);
    const accounts = new AccountsPage(page);
    await money.visit('/money');
    await money.addTransaction({
        kind: 'income',
        amount: '500',
        newAccount: { name: 'Wallet' },
        category: 'other',
        note: 'Opening wallet',
    });
    // The first page of accounts is full, so the new one is written after the pages of the ledger.
    await accounts.turnBook({ spreads: 2 });
    await accounts.checkAccounts({ accounts: [{ name: 'Wallet', balance: '₹500.00' }] });
    await accounts.turnBook({ spreads: -2 });
    await money.addTransaction({ amount: '120', account: 'Wallet', category: 'transport', note: 'Bus pass' });
    await money.checkTransaction('Bus pass', { amount: '-₹120.00' });

    await page.reload();

    await money.checkTransaction('Bus pass', { amount: '-₹120.00' });
    await accounts.turnBook({ spreads: 2 });
    await accounts.checkAccounts({ accounts: [{ name: 'Wallet', balance: '₹380.00' }] });
});

// Test Description: cleared data stays cleared.
test('clear workspace stays deleted', { tag: '@regression' }, async ({ page }) => {
    const today = new TodayPage(page);
    await today.visit();
    await today.checkSection('tasks', { text: SAMPLE.task });

    await today.clearWorkspaceData({ answer: 'yes' });
    await today.checkToday({ isEmpty: true });
    await page.reload();

    await today.checkToday({ isEmpty: true });
});

// Test Description: the API refusals reach the modal in the demo build too.
test('refuses bad input like the server does', { tag: '@regression' }, async ({ page }) => {
    const today = new TodayPage(page);
    await today.visit();

    const tasks = new TasksPage(page);
    await tasks.addTask({ title: '   ' }, { submit: { heading: 'New Task', error: 'title:' } });
    await tasks.modal.checkDialog({ error: 'title:' });
});

// Test Description: a new demo journal is empty and separate.
test('keeps separate journal profiles isolated in the demo', { tag: '@regression' }, async ({ page }) => {
    const today = new TodayPage(page);
    const tasks = new TasksPage(page);
    await today.visit();
    await tasks.checkTask(SAMPLE.task, {});

    await today.addProfile({ name: 'Business', icon: '💼' });
    await today.checkToday({ isEmpty: true });

    await tasks.addTask({ title: 'Send quarterly report' });
    await tasks.checkTask('Send quarterly report', {});

    await today.configureSettings({ profile: 'Personal Journal' });
    await tasks.checkTask(SAMPLE.task, {});
    await expect(tasks.selectors.row('Send quarterly report')).toHaveCount(0);
});

// Test Description: the demo keeps its accounts in the browser, where a forgotten password can be replaced too.
test('a forgotten password is replaced in the demo', { tag: '@regression' }, async ({ page }) => {
    const signIn = new SignInPage(page);
    const account = { username: 'visitor', email: 'visitor@example.com', password: 'Passw0rd!' };
    await signIn.signOut();
    const code = await signIn.signUp(account);
    await page.reload();
    await signIn.signOut();

    await signIn.selectors.forgotten.click();
    await signIn.reset(account.username, code, 'An0ther-one');
    await signIn.keepCode();

    await expect(page.getByText('This book belongs to visitor')).toBeVisible();
});
