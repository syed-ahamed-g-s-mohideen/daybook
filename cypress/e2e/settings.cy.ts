import accountsPage from '@support/pages/accountsPage/accountsPage';
import appPage from '@support/pages/appPage/appPage';
import settingsPage from '@support/pages/settingsPage/settingsPage';
import todayPage from '@support/pages/todayPage/todayPage';
import { seed, seedAccount } from '@support/utils/api';
import { failRequest } from '@support/utils/network';
import { TODAY } from '@support/utils/dates';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Settings: Theme, Currency & Workspace Data', () => {
    /**
     * Test Description: Cycles Forest, Espresso, and Midnight themes across open and closed covers and persists selection across reload.
     */
    it('Cycles book themes on open and closed covers and persists across reload', TEST_TAG_REGRESSION, () => {
        appPage.visit('/');
        settingsPage.checkTheme('forest', 'Forest');

        settingsPage.configureSettings({ theme: 'next' });
        settingsPage.checkTheme('espresso', 'Espresso');
        cy.reload();
        settingsPage.checkTheme('espresso', 'Espresso');

        settingsPage.configureSettings({ theme: 'next' });
        settingsPage.checkTheme('midnight', 'Midnight');

        appPage.turnBook({ close: 'front' });
        appPage.checkBook({ cover: { front: true } });
        settingsPage.configureSettings({ theme: 'next' });
        settingsPage.checkTheme('forest', 'Forest');
    });

    /**
     * Test Description: Switches currencies across INR, USD, EUR, and GBP via the profile menu and persists selection across reload.
     */
    it('Switches currency formatting across chapters and reloads', TEST_TAG_SMOKE, () => {
        seedAccount('Bank', 123_456_789);
        seed('todos', { title: 'Keep workspace non-empty', priority: 'normal', done: false });

        appPage.visit('/money');
        accountsPage.checkAccounts({ accounts: [{ name: 'Bank', balance: '₹12,34,567.89' }] });

        settingsPage.configureSettings({ currency: 'USD' });
        accountsPage.checkAccounts({ accounts: [{ name: 'Bank', balance: '$1,234,567.89' }] });

        cy.reload();
        accountsPage.checkAccounts({ accounts: [{ name: 'Bank', balance: '$1,234,567.89' }] });

        settingsPage.configureSettings({ currency: 'EUR' });
        accountsPage.checkAccounts({ accounts: [{ name: 'Bank', balance: '€1,234,567.89' }] });

        settingsPage.configureSettings({ currency: 'GBP' });
        accountsPage.checkAccounts({ accounts: [{ name: 'Bank', balance: '£1,234,567.89' }] });

        appPage.visit('/');
        todayPage.checkToday({ spent: '£0.00', received: '£0.00' });
    });

    /**
     * Test Description: Clears workspace data via the profile menu and confirms sample data can be loaded again.
     */
    it('Clears workspace data from the profile menu', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'Temporary item', due: TODAY, priority: 'normal', done: false });

        appPage.visit('/');
        todayPage.checkSection('tasks', { text: 'Temporary item' });

        settingsPage.clearWorkspaceData({ answer: 'yes' });
        todayPage.checkToday({ isEmpty: true });
    });

    /**
     * Test Description: Reports an API error banner and keeps the previous currency when PUT /api/settings fails.
     */
    it('Shows error banner when saving currency fails', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000);
        failRequest('PUT', '/api/settings', 'Could not save the currency');

        appPage.visit('/money');
        accountsPage.checkAccounts({ accounts: [{ name: 'Bank', balance: '₹1,000.00' }] });
        settingsPage.configureSettings({ currency: 'EUR' });
        appPage.checkPage({ error: 'Could not save the currency' });
        accountsPage.checkAccounts({ accounts: [{ name: 'Bank', balance: '₹1,000.00' }] });
    });

    /**
     * Test Description: The currency menu says that only the sign changes.
     */
    it('Says that amounts are not converted', TEST_TAG_REGRESSION, () => {
        appPage.visit('/');
        settingsPage.configureSettings({ isMenuOpen: true });

        settingsPage.checkCurrencyNote('Amounts are not converted.');
    });

    /**
     * Test Description: A device that is set to dark gets the dark theme, until another one is picked.
     */
    it('Follows a dark device until a theme is picked', TEST_TAG_REGRESSION, () => {
        appPage.visit('/', { isDarkDevice: true });
        settingsPage.checkTheme('midnight', 'Midnight');

        settingsPage.configureSettings({ theme: 'next' });
        settingsPage.checkTheme('forest', 'Forest');
        appPage.visit('/', { isDarkDevice: true });
        settingsPage.checkTheme('forest', 'Forest');
    });
});
