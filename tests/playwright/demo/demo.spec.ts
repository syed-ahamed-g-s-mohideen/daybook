import { MoneyPage } from '@pw/pages/moneyPage/moneyPage';
import { NotesPage } from '@pw/pages/notesPage/notesPage';
import { TodayPage } from '@pw/pages/todayPage/todayPage';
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

// Test Description: someone who has never opened the demo sees it filled with sample data.
test('a first visit shows the sample data', { tag: '@smoke' }, async ({ page }) => {
    const today = new TodayPage(page);

    await today.open();

    await expect(today.selectors.tasksCard).toContainText('Renew the bike insurance');
    await today.verifyMonth('₹2,750.00', '₹60,000.00');
    await expect(today.selectors.emptyBanner).toBeHidden();
});

// Test Description: what a visitor saved before is shown as it was, with no sample mixed in.
test('leaves saved data alone', { tag: '@regression' }, async ({ page }) => {
    await page.addInitScript(() => {
        const notes = [{ id: 'mine', title: 'My own note', body: '', pinned: false }];
        localStorage.setItem('daybook:default', JSON.stringify({ notes }));
    });
    const notes = new NotesPage(page);

    await notes.open();

    await notes.verifyAllTitles(['My own note']);
});

// Test Description: a task added in the demo is still there after a reload.
test('keeps a task after a reload', { tag: '@smoke' }, async ({ page }) => {
    const today = new TodayPage(page);
    await today.open();

    await today.addTask({ title: 'Try the demo' });
    await expect(today.selectors.taskRow('Try the demo')).toBeVisible();
    await page.reload();

    await expect(today.selectors.taskRow('Try the demo')).toBeVisible();
});

// Test Description: two windows saving notes at the same moment do not undo each other.
test('keeps what two windows add at once', { tag: '@regression' }, async ({ page, context }) => {
    const first = new NotesPage(page);
    const second = new NotesPage(await context.newPage());
    await first.open();
    await second.open();
    await expect(second.selectors.note('Book list')).toBeVisible();

    await Promise.all([
        (async () => {
            for (let i = 0; i < 10; i += 1) await first.addNote(`Left ${i}`, '');
        })(),
        (async () => {
            for (let i = 0; i < 10; i += 1) await second.addNote(`Right ${i}`, '');
        })(),
    ]);
    // The form closes once its note is saved, and a reload before that would cut the last save off.
    await expect(first.selectors.modal).toBeHidden();
    await expect(second.selectors.modal).toBeHidden();
    await page.reload();

    for (const side of ['Left ', 'Right ']) {
        await first.search(side);
        await expect(first.selectors.allNotesHeading).toHaveText('All Notes (10)');
    }
});

// Test Description: once the demo is open it needs no network.
test('keeps working without a network', { tag: '@regression' }, async ({ page, context }) => {
    const today = new TodayPage(page);
    await today.open();
    await expect(today.selectors.taskRow('Renew the bike insurance')).toBeVisible();
    await context.setOffline(true);

    await today.addTask({ title: 'Added offline' });

    await expect(today.selectors.taskRow('Added offline')).toBeVisible();
});

// Test Description: the currency works without a server and is kept across reloads.
test('keeps the chosen currency', { tag: '@regression' }, async ({ page }) => {
    const today = new TodayPage(page);
    await today.open();
    await today.verifyMonth('₹2,750.00', '₹60,000.00');

    await today.chooseCurrency('EUR');
    await today.verifyMonth('€2,750.00', '€60,000.00'); // it shows once it is saved
    await page.reload();

    await today.verifyMonth('€2,750.00', '€60,000.00');
});

// Test Description: balances are calculated in the page and kept after a reload.
test('keeps money records', { tag: '@regression' }, async ({ page }) => {
    const money = new MoneyPage(page);
    await money.open();
    await money.addTransaction({
        kind: 'income',
        amount: '500',
        customAccount: 'Wallet',
        category: 'other',
        note: 'Opening wallet',
    });
    await money.verifyAccountBalance('Wallet', '₹500.00');
    await money.addTransaction({ amount: '120', account: 'Wallet', category: 'transport', note: 'Bus pass' });
    await money.verifyAmount('Bus pass', '-₹120.00');

    await page.reload();

    await money.verifyAccountBalance('Wallet', '₹380.00');
});

// Test Description: clearing workspace data empties the device copy, and sample data does not come back.
test('clear workspace stays deleted', { tag: '@regression' }, async ({ page }) => {
    const today = new TodayPage(page);
    await today.open();
    await expect(today.selectors.tasksCard).toContainText('Renew the bike insurance');

    await today.clearWorkspace();
    await expect(today.selectors.emptyBanner).toBeVisible();
    await page.reload();

    await expect(today.selectors.emptyBanner).toBeVisible();
});

// Test Description: the API refusals reach the modal in the demo build too.
test('refuses bad input like the server does', { tag: '@regression' }, async ({ page }) => {
    const today = new TodayPage(page);
    await today.open();

    await today.addTask({ title: '   ' });

    await expect(today.selectors.modalError).toContainText('title:');
});

// Test Description: creating a new journal profile in the offline demo starts empty and stays separate from Personal Journal.
test('keeps separate journal profiles isolated in the demo', { tag: '@regression' }, async ({ page }) => {
    const today = new TodayPage(page);
    await today.open();
    await expect(today.selectors.taskRow('Renew the bike insurance')).toBeVisible();

    await today.createProfile('Business', '💼');
    await expect(today.selectors.emptyBanner).toBeVisible();

    await today.addTask({ title: 'Send quarterly report' });
    await expect(today.selectors.taskRow('Send quarterly report')).toBeVisible();

    await today.switchProfile('Personal Journal');
    await expect(today.selectors.taskRow('Renew the bike insurance')).toBeVisible();
    await expect(today.selectors.taskRow('Send quarterly report')).toHaveCount(0);
});
