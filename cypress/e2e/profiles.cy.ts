import appPage from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import settingsPage from '@support/pages/settingsPage/settingsPage';
import todayPage from '@support/pages/todayPage/todayPage';
import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { watchRequest } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';
import tasksPage from '@support/pages/tasksPage/tasksPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';

describe('Profiles & Workspace Isolation', () => {
    /**
     * Test Description: Creates isolated journal profiles via modal, handles blank/duplicate/symbol-only names, switches profiles, and clears workspace data.
     */
    it('Creates, switches, isolates, and clears journal profiles', TEST_TAG_SMOKE, () => {
        const suffix = Cypress._.random(1_000_000);
        const bizName = `Business ${suffix}`;
        const bizSlug = `business-${suffix}`;
        seed('todos', { title: 'Personal task', due: TODAY, priority: 'normal', done: false });

        appPage.visit('/');
        todayPage.checkSection('tasks', { text: 'Personal task' });

        settingsPage.configureSettings({ isMenuOpen: true });
        settingsPage.configureSettings({ isMenuOpen: false });
        settingsPage.checkProfile({ menuOpen: false });

        settingsPage.addProfile({}, { submit: false });
        modalPage.checkDialog({ heading: 'New Journal Profile' });
        modalPage.configureProfile({ name: '   ', icon: '💼' });
        modalPage.submit({ error: 'Enter a profile name.' });

        modalPage.configureProfile({ name: bizName });
        modalPage.checkProfileForm({ icon: '💼' });
        modalPage.submit();
        settingsPage.checkProfile({ label: bizName });
        todayPage.checkToday({ isEmpty: true });

        tasksPage.addTask({ title: 'Business invoice' });
        todayPage.checkSection('tasks', { text: 'Business invoice' });

        settingsPage.addProfile({ name: bizName });
        settingsPage.configureSettings({ isMenuOpen: true });
        settingsPage.checkProfile({ optionIds: [bizSlug, `${bizSlug}-2`] });
        settingsPage.configureSettings({ isMenuOpen: false });

        settingsPage.addProfile({ name: '!!!' });
        settingsPage.configureSettings({ isMenuOpen: true });
        settingsPage.checkProfile({ optionIds: ['journal'] });
        settingsPage.configureSettings({ isMenuOpen: false });

        settingsPage.configureSettings({ profile: bizName });
        todayPage.checkSection('tasks', { count: 1, text: 'Business invoice' });
        settingsPage.clearWorkspaceData({ answer: 'yes' });
        todayPage.checkToday({ isEmpty: true });

        cy.reload();
        settingsPage.configureSettings({ isMenuOpen: true });
        settingsPage.checkProfile({ optionIds: [bizSlug, `${bizSlug}-2`, 'journal'] });
    });

    /**
     * Test Description: Handles missing workspace cookie, unknown external workspace cookie, legacy profiles without icons, and partial workspace metadata.
     */
    it('Handles default cookie, external cookie, and partial localStorage metadata', TEST_TAG_REGRESSION, () => {
        const extWs = `ext-${Cypress._.random(1_000_000)}`;
        cy.clearCookie('workspace');
        appPage.visit('/');
        settingsPage.checkProfile({ label: 'Personal Journal' });

        cy.window().then((win) => {
            win.localStorage.setItem('daybook:profiles', JSON.stringify([{ id: 'saved-one', name: 'Saved' }]));
            win.localStorage.setItem(`daybook:meta:${extWs}`, JSON.stringify({}));
            win.localStorage.setItem('daybook:theme', 'midnight');
            win.localStorage.setItem('daybook:bookmark', 'none');
        });
        cy.setCookie('workspace', extWs);
        cy.reload();
        settingsPage.checkProfile({ label: 'Personal Journal' });
        settingsPage.checkTheme('midnight', 'Midnight');
        settingsPage.configureSettings({ isMenuOpen: true });
        settingsPage.checkProfile({ optionIds: ['saved-one'] });
        settingsPage.configureSettings({ isMenuOpen: false });

        seedAccount('Wallet', 50_000).then(() => {
            const waitAccounts = watchRequest('GET', '/api/accounts', 'walletLoad');
            cy.reload();
            waitAccounts();
            transactionsPage.addTransaction(
                { amount: '10', account: 'Wallet', note: `Coffee ${TODAY}` },
                { from: 'today' },
            );
            todayPage.checkToday({ spent: '₹10.00', received: '₹0.00' });
        });
    });
});
