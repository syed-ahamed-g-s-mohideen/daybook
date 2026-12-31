import { AccountsPage } from '@pw/pages/accountsPage/accountsPage';
import { NotesPage } from '@pw/pages/notesPage/notesPage';
import { SettingsPage } from '@pw/pages/settingsPage/settingsPage';
import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { expect, test } from '@pw/fixtures/test';
import { sampleTotals } from '../../sample';

// Test Description: the currency applies everywhere and stays.
test('the currency applies everywhere', { tag: '@smoke' }, async ({ page, api }) => {
    await api.loadSample();
    const settings = new SettingsPage(page);
    const today = new TodayPage(page);
    await settings.visit();

    await settings.configureSettings({ currency: 'USD' });
    await today.checkToday(sampleTotals({ sign: '$' }));

    await page.reload();
    await today.checkToday(sampleTotals({ sign: '$' }));
    expect(await api.verifyCall('GET', '/api/settings', 200)).toEqual({ currency: 'USD' });
});

const FORMATS = [
    { currency: 'INR', shown: '₹12,34,567.89' },
    { currency: 'USD', shown: '$1,234,567.89' },
    { currency: 'EUR', shown: '€1,234,567.89' },
    { currency: 'GBP', shown: '£1,234,567.89' },
] as const;

for (const { currency, shown } of FORMATS) {
    // Test Description: each currency formats balances with its own symbol and digit grouping.
    test(`${currency} amounts are formatted`, { tag: '@regression' }, async ({ page, api }) => {
        await api.add('accounts', { name: 'Bank', type: 'bank', opening: 123_456_789 });
        await api.verifyCall('PUT', '/api/settings', 200, { currency });
        const accounts = new AccountsPage(page);

        await accounts.visit('/money');

        await accounts.checkAccounts({ accounts: [{ name: 'Bank', balance: shown }] });
    });
}

// Test Description: the theme button cycles through Forest, Espresso, and Midnight themes.
test('the theme toggle cycles book themes', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const settings = new SettingsPage(page);
    await settings.visit();

    await settings.checkTheme('forest', 'Forest');
    await settings.configureSettings({ theme: 'next' });
    await settings.checkTheme('espresso', 'Espresso');
    await page.reload();
    await settings.checkTheme('espresso', 'Espresso');
    await settings.configureSettings({ theme: 'next' });
    await settings.checkTheme('midnight', 'Midnight');
    await settings.configureSettings({ theme: 'next' });
    await settings.checkTheme('forest', 'Forest');
});

// Test Description: Reset keeps the chosen currency.
test('reset button restores sample data', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('notes', { title: 'Mine', body: '', pinned: false });
    await api.verifyCall('PUT', '/api/settings', 200, { currency: 'USD' });
    const settings = new SettingsPage(page);
    const today = new TodayPage(page);
    await settings.visit();

    await settings.resetData({ answer: 'yes' });

    await today.checkToday(sampleTotals({ sign: '$' }));
    expect((await api.list('notes')).map((note) => note.title)).toEqual(['Ideas for the weekend', 'Book list']);
    expect(await api.verifyCall('GET', '/api/settings', 200)).toEqual({ currency: 'USD' });
});

// Test Description: Clear Workspace Data empties the journal and returns the empty banner.
test('clear workspace empties all data', { tag: '@smoke' }, async ({ page, api }) => {
    await api.loadSample();
    const settings = new SettingsPage(page);
    const today = new TodayPage(page);
    await settings.visit();
    await today.checkToday({ isEmpty: false });

    await settings.clearWorkspaceData({ answer: 'yes' });

    await today.checkToday({ isEmpty: true });
    expect(await api.list('notes')).toEqual([]);
    expect(await api.verifyCall('GET', '/api/settings', 200)).toEqual({ currency: 'INR' });
});

// Test Description: two windows work in different profiles, and each one saves into its own.
test('a window keeps its profile when another one switches', { tag: '@smoke' }, async ({ page, context, api }) => {
    const notes = new NotesPage(page);
    await notes.visit('/notes');
    const secondWindow = new SettingsPage(await context.newPage());
    await secondWindow.visit();
    await secondWindow.addProfile({ name: 'Business' });
    await secondWindow.checkProfile({ label: 'Business' });

    await notes.addNote({ title: 'Private', body: '' });

    await notes.checkZone('all', { titles: ['Private'] });
    expect((await api.list('notes')).map((note) => note.title)).toEqual(['Private']);
});

// Test Description: the last profile reopens after a restart.
test('the last profile is open after the browser was closed', { tag: '@regression' }, async ({ page, browser }) => {
    const settings = new SettingsPage(page);
    await settings.visit();
    await settings.addProfile({ name: 'Business', icon: '💼' });
    await settings.checkProfile({ label: 'Business' });

    const { cookies, origins } = await page.context().storageState();
    const kept = { cookies: cookies.filter(({ expires }) => expires > 0), origins };
    const reopened = await browser.newContext({ storageState: kept, baseURL: new URL('/', page.url()).href });
    const again = new SettingsPage(await reopened.newPage());
    await again.visit();

    await again.checkProfile({ label: 'Business' });
    await reopened.close();
});

// Test Description: answering no keeps the journal.
test('saying no to clearing keeps the data', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const before = await api.list('notes');
    const settings = new SettingsPage(page);
    const today = new TodayPage(page);
    await settings.visit();

    await settings.clearWorkspaceData({ answer: 'no', journal: 'Personal Journal' });

    await today.checkToday({ isEmpty: false });
    await today.checkToday(sampleTotals());
    expect(await api.list('notes')).toEqual(before);
});
