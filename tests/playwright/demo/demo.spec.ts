import { AccountsPage } from '@pw/pages/accountsPage/accountsPage';
import { SettingsPage } from '@pw/pages/settingsPage/settingsPage';
import { TasksPage } from '@pw/pages/tasksPage/tasksPage';
import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { TransactionsPage } from '@pw/pages/transactionsPage/transactionsPage';
import { expect, test } from '@pw/fixtures/test';

// The demo build has no server: every test starts with an empty browser and adds data on screen.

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

// Test Description: a task added in the demo is still there after a reload.
test('keeps a task after a reload', { tag: '@smoke' }, async ({ page }) => {
    const tasks = new TasksPage(page);
    await tasks.open();

    await tasks.addTask({ title: 'Try the demo' });
    await tasks.verifyTitles(['Try the demo']);
    await page.reload();

    await tasks.verifyTitles(['Try the demo']);
});

// Test Description: once the demo is open it needs no network.
test('keeps working without a network', { tag: '@regression' }, async ({ page, context }) => {
    const tasks = new TasksPage(page);
    await tasks.open();
    await context.setOffline(true);

    await tasks.addTask({ title: 'Added offline' });

    await tasks.verifyTitles(['Added offline']);
});

// Test Description: sample data and the currency work without a server and are kept.
test('works with sample data and settings', { tag: '@regression' }, async ({ page }) => {
    const today = new TodayPage(page);
    const settings = new SettingsPage(page);
    await today.open();
    await today.loadSample();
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

// Test Description: deleting everything empties the device's copy.
test('delete everything stays deleted', { tag: '@regression' }, async ({ page }) => {
    const today = new TodayPage(page);
    const settings = new SettingsPage(page);
    await today.open();
    await today.loadSample();
    await expect(today.selectors.dueTasks).toContainText('Renew the bike insurance');

    await today.goTo('Settings');
    await settings.deleteEverything(true);
    await settings.verifyStatus('Everything was deleted');
    await page.reload();
    await today.goTo('Today');

    await expect(today.selectors.welcome).toBeVisible();
});

// Test Description: the API's refusals reach the screen in the demo too.
test('refuses bad input like the server does', { tag: '@regression' }, async ({ page }) => {
    const tasks = new TasksPage(page);
    await tasks.open();

    await tasks.addTask({ title: '   ' });

    await expect(tasks.selectors.error).toContainText('title:');
});
