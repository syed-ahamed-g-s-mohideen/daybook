import { AccountsPage } from '@pw/pages/accountsPage/accountsPage';
import { NotesPage } from '@pw/pages/notesPage/notesPage';
import { SettingsPage } from '@pw/pages/settingsPage/settingsPage';
import { TasksPage } from '@pw/pages/tasksPage/tasksPage';
import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { TransactionsPage } from '@pw/pages/transactionsPage/transactionsPage';
import { expect, test } from '@pw/fixtures/test';

// The demo build has no server: every test starts as a first visit (no workspace cookie), which shows sample data.
test.use({ storageState: { cookies: [], origins: [] } });

let apiRequests: string[];

test.beforeEach(({ page }) => {
    apiRequests = [];
    page.on('request', (request) => {
        if (new URL(request.url()).pathname.startsWith('/api')) apiRequests.push(request.url());
    });
});

test.afterEach(() => {
    expect(apiRequests, 'requests sent to a server').toEqual([]);
});

// Test Description: someone who has never opened the demo sees it filled in.
test('a first visit shows the sample data', { tag: '@smoke' }, async ({ page }) => {
    const today = new TodayPage(page);

    await today.open();

    await expect(today.selectors.dueTasks).toContainText('Renew the bike insurance');
    await today.verifyMonth('₹2,750.00', '₹60,000.00');
    await expect(today.selectors.welcome).toBeHidden();
});

// Test Description: what a visitor saved before is shown as it was, with no sample mixed in.
test('leaves saved data alone', { tag: '@regression' }, async ({ page }) => {
    await page.addInitScript(() => {
        const notes = [{ id: 'mine', title: 'My own note', body: '', pinned: false }];
        localStorage.setItem('daybook:default', JSON.stringify({ notes }));
    });
    const notes = new NotesPage(page);

    await notes.open();

    await notes.verifyTitles(['My own note']);
});

// Test Description: a task added in the demo is still there after a reload.
test('keeps a task after a reload', { tag: '@smoke' }, async ({ page }) => {
    const tasks = new TasksPage(page);
    await tasks.open();

    await tasks.addTask({ title: 'Try the demo' });
    await expect(tasks.selectors.row('Try the demo')).toBeVisible();
    await page.reload();

    await expect(tasks.selectors.row('Try the demo')).toBeVisible();
});

// Test Description: two windows saving at the same moment do not undo each other.
test('keeps what two windows add at once', { tag: '@regression' }, async ({ page, context }) => {
    const first = new TasksPage(page);
    const second = new TasksPage(await context.newPage());
    await first.open();
    await second.open();
    await expect(second.selectors.row('Call the plumber')).toBeVisible();
    const titles = (window: string) => Array.from({ length: 40 }, (_, index) => `${window} ${index}`);

    await Promise.all([first.addAtOnce(titles('Left')), second.addAtOnce(titles('Right'))]);
    await page.reload();

    await expect(first.selectors.row('Left ')).toHaveCount(40);
    await expect(first.selectors.row('Right ')).toHaveCount(40);
});

// Test Description: once the demo is open it needs no network.
test('keeps working without a network', { tag: '@regression' }, async ({ page, context }) => {
    const tasks = new TasksPage(page);
    await tasks.open();
    await expect(tasks.selectors.row('Call the plumber')).toBeVisible();
    await context.setOffline(true);

    await tasks.addTask({ title: 'Added offline' });

    await expect(tasks.selectors.row('Added offline')).toBeVisible();
});

// Test Description: the currency works without a server and is kept.
test('keeps the chosen currency', { tag: '@regression' }, async ({ page }) => {
    const today = new TodayPage(page);
    const settings = new SettingsPage(page);
    await today.open();
    await today.verifyMonth('₹2,750.00', '₹60,000.00');

    await today.goTo('Settings');
    await settings.chooseCurrency('EUR');
    await page.reload();
    await today.goTo('Today');

    await today.verifyMonth('€2,750.00', '€60,000.00');
});

// Test Description: balances are worked out in the page and kept after a reload.
test('keeps money records', { tag: '@regression' }, async ({ page }) => {
    const accounts = new AccountsPage(page);
    const transactions = new TransactionsPage(page);
    await accounts.open();
    await accounts.add('Wallet', 'cash', '500');
    await accounts.verifyBalance('Wallet', '₹500.00');
    await transactions.open();
    await transactions.add({ amount: '120', account: 'Wallet', note: 'Bus pass' });
    await transactions.verifyAmount('Bus pass', '-₹120.00');

    await page.reload();
    await accounts.open();

    await accounts.verifyBalance('Wallet', '₹380.00');
});

// Test Description: deleting everything empties the device's copy, and the sample does not come back.
test('delete everything stays deleted', { tag: '@regression' }, async ({ page }) => {
    const today = new TodayPage(page);
    const settings = new SettingsPage(page);
    await today.open();
    await expect(today.selectors.dueTasks).toContainText('Renew the bike insurance');

    await today.goTo('Settings');
    await settings.deleteEverything(true);
    await settings.verifyStatus('Everything was deleted');
    await page.reload();
    await today.goTo('Today');
    await expect(today.selectors.welcome).toBeVisible();
    await page.reload();

    await expect(today.selectors.welcome).toBeVisible();
});

// Test Description: the API's refusals reach the screen in the demo too.
test('refuses bad input like the server does', { tag: '@regression' }, async ({ page }) => {
    const tasks = new TasksPage(page);
    await tasks.open();

    await tasks.addTask({ title: '   ' });

    await expect(tasks.selectors.error).toContainText('title:');
});

// Test Description: creating a new account profile in the offline demo starts empty and stays separate from Personal.
test('keeps separate account profiles isolated in the demo', { tag: '@regression' }, async ({ page }) => {
    const tasks = new TasksPage(page);
    await tasks.open();
    await expect(tasks.selectors.row('Renew the bike insurance')).toBeVisible();

    await page.locator('[data-test="new-workspace"]').click();
    await page.locator('[data-test="workspace-name"]').fill('Business');
    await page.locator('[data-test="workspace-create"]').click();
    await expect(tasks.selectors.empty).toHaveText('No tasks to show.');

    await tasks.addTask({ title: 'Send quarterly report' });
    await expect(tasks.selectors.row('Send quarterly report')).toBeVisible();

    await page.locator('[data-test="workspace-select"]').selectOption({ label: 'Personal' });
    await expect(tasks.selectors.row('Renew the bike insurance')).toBeVisible();
    await expect(tasks.selectors.row('Send quarterly report')).toBeHidden();
});
