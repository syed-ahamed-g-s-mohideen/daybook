import { AccountsPage } from '@pw/pages/accountsPage/accountsPage';
import { NotesPage } from '@pw/pages/notesPage/notesPage';
import { SettingsPage } from '@pw/pages/settingsPage/settingsPage';
import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { expect, test } from '@pw/fixtures/test';

// Test Description: choosing a currency in the profile dropdown applies across chapters and survives reload.
test('the currency applies everywhere', { tag: '@smoke' }, async ({ page, api }) => {
    await api.loadSample();
    const settings = new SettingsPage(page);
    const today = new TodayPage(page);
    await settings.open();

    await settings.chooseCurrency('USD');
    await today.verifyMonth('$2,750.00', '$60,000.00');

    await page.reload();
    await today.verifyMonth('$2,750.00', '$60,000.00');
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

        await accounts.open();

        await accounts.verifyBalance('Bank', shown);
    });
}

// Test Description: the theme button cycles through Forest, Espresso, and Midnight themes.
test('the theme toggle cycles book themes', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const settings = new SettingsPage(page);
    await settings.open();

    await settings.verifyTheme('forest');
    await settings.cycleTheme();
    await settings.verifyTheme('espresso');
    await settings.cycleTheme();
    await settings.verifyTheme('midnight');
    await settings.cycleTheme();
    await settings.verifyTheme('forest');
});

// Test Description: Reset replaces current data with sample data and preserves the chosen currency.
test('reset button restores sample data', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('notes', { title: 'Mine', body: '', pinned: false });
    await api.verifyCall('PUT', '/api/settings', 200, { currency: 'USD' });
    const settings = new SettingsPage(page);
    const today = new TodayPage(page);
    await settings.open();

    await settings.resetToSample();

    await today.verifyMonth('$2,750.00', '$60,000.00');
    expect((await api.list('notes')).map((note) => note.title)).toEqual(['Ideas for the weekend', 'Book list']);
    expect(await api.verifyCall('GET', '/api/settings', 200)).toEqual({ currency: 'USD' });
});

// Test Description: Clear Workspace Data empties the journal and returns the empty banner.
test('clear workspace empties all data', { tag: '@smoke' }, async ({ page, api }) => {
    await api.loadSample();
    const settings = new SettingsPage(page);
    const today = new TodayPage(page);
    await settings.open();
    await expect(today.selectors.emptyBanner).toBeHidden();

    await settings.clearWorkspace();

    await expect(today.selectors.emptyBanner).toBeVisible();
    expect(await api.list('notes')).toEqual([]);
    expect(await api.verifyCall('GET', '/api/settings', 200)).toEqual({ currency: 'INR' });
});

// Test Description: two windows work in different profiles, and each one saves into its own.
test('a window keeps its profile when another one switches', { tag: '@smoke' }, async ({ page, context, api }) => {
    const notes = new NotesPage(page);
    await notes.open();
    const secondWindow = new SettingsPage(await context.newPage());
    await secondWindow.open();
    await secondWindow.createProfile('Business');
    await expect(secondWindow.selectors.profileTrigger).toContainText('Business');

    await notes.addNote('Private', '');

    await notes.verifyAllTitles(['Private']);
    expect((await api.list('notes')).map((note) => note.title)).toEqual(['Private']);
});

// Test Description: the last profile opens again after the browser was closed, which ends its session cookies.
test('the last profile is open after the browser was closed', { tag: '@regression' }, async ({ page, browser }) => {
    const settings = new SettingsPage(page);
    await settings.open();
    await settings.createProfile('Business');
    await expect(settings.selectors.profileTrigger).toContainText('Business');

    const { cookies, origins } = await page.context().storageState();
    const kept = { cookies: cookies.filter(({ expires }) => expires > 0), origins };
    const reopened = await browser.newContext({ storageState: kept, baseURL: new URL('/', page.url()).href });
    const again = new SettingsPage(await reopened.newPage());
    await again.open();

    await expect(again.selectors.profileTrigger).toContainText('Business');
    await reopened.close();
});
