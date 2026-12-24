import { AccountsPage } from '@pw/pages/accountsPage/accountsPage';
import { SettingsPage } from '@pw/pages/settingsPage/settingsPage';
import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { expect, test } from '@pw/fixtures/test';

// Test Description: the chosen currency is used on other pages and after a reload.
test('the currency applies everywhere', { tag: '@smoke' }, async ({ page, api }) => {
    await api.loadSample();
    const settings = new SettingsPage(page);
    const today = new TodayPage(page);
    await settings.open();

    await settings.chooseCurrency('USD');
    await today.goTo('Today');
    await today.verifyMonth('$2,750.00', '$60,000.00');

    await page.reload();
    await today.verifyMonth('$2,750.00', '$60,000.00');
});

const FORMATS = [
    { currency: 'INR', shown: '₹12,34,567.89' },
    { currency: 'USD', shown: '$1,234,567.89' },
    { currency: 'EUR', shown: '€1,234,567.89' },
    { currency: 'GBP', shown: '£1,234,567.89' },
];

for (const { currency, shown } of FORMATS) {
    // Test Description: each currency uses its own symbol and digit grouping.
    test(`${currency} amounts are formatted`, { tag: '@regression' }, async ({ page, api }) => {
        await api.add('accounts', { name: 'Bank', type: 'bank', opening: 123_456_789 });
        await api.verifyCall('PUT', '/api/settings', 200, { currency });
        const accounts = new AccountsPage(page);

        await accounts.open();

        await accounts.verifyBalance('Bank', shown);
    });
}

// Test Description: replacing with sample data asks first; saying no keeps the data, yes replaces it.
test('sample data replaces what is there only after confirming', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('notes', { title: 'Mine', body: '', pinned: false });
    const settings = new SettingsPage(page);
    await settings.open();

    expect(await settings.loadSample(false)).toBe('Replace everything you have added with sample data?');
    expect((await api.list('notes')).map((note) => note.title)).toEqual(['Mine']);

    await settings.loadSample(true);
    await settings.verifyStatus('Sample data loaded');
    expect((await api.list('notes')).map((note) => note.title)).toEqual(['Ideas for the weekend', 'Book list']);
});

// Test Description: deleting everything asks first, and saying no keeps the data.
test('everything is deleted only after confirming', { tag: '@smoke' }, async ({ page, api }) => {
    await api.loadSample();
    const settings = new SettingsPage(page);
    await settings.open();

    expect(await settings.deleteEverything(false)).toBe('Delete everything you have added?');
    expect(await api.list('notes')).toHaveLength(2);

    await settings.deleteEverything(true);
    await settings.verifyStatus('Everything was deleted');
    expect(await api.list('notes')).toEqual([]);
});

const RESETS = [
    {
        action: 'replacing with sample data',
        done: 'Sample data loaded',
        currency: 'USD', // a preference, so sample data keeps it
        reset: (settings: SettingsPage) => settings.loadSample(true),
    },
    {
        action: 'deleting everything',
        done: 'Everything was deleted',
        currency: 'INR',
        reset: (settings: SettingsPage) => settings.deleteEverything(true),
    },
];

for (const { action, done, currency, reset } of RESETS) {
    // Test Description: after a reset the currency on screen and the saved one are the expected one.
    test(`has the right currency after ${action}`, { tag: '@regression' }, async ({ page, api }) => {
        const settings = new SettingsPage(page);
        await settings.open();
        await settings.chooseCurrency('USD');

        await reset(settings);
        await settings.verifyStatus(done);

        await expect(settings.selectors.currency).toHaveValue(currency);
        expect(await api.verifyCall('GET', '/api/settings', 200)).toEqual({ currency });
    });
}
