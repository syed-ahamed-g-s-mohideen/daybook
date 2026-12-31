import appPage from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import settingsPage from '@support/pages/settingsPage/settingsPage';
import todayPage from '@support/pages/todayPage/todayPage';
import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { watchRequest } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Profiles & Workspace Isolation', () => {
    /**
     * Test Description: Creates isolated journal profiles via modal, handles blank/duplicate/symbol-only names, switches profiles, and clears workspace data.
     */
    it('Creates, switches, isolates, and clears journal profiles', TEST_TAG_SMOKE, () => {
        const suffix = Cypress._.random(1_000_000);
        const bizName = `Business ${suffix}`;
        const bizSlug = `business-${suffix}`;
        seed('todos', { title: 'Personal task', due: TODAY, priority: 'normal', done: false });

        todayPage.open();
        todayPage.verifySection('tasks', { text: 'Personal task' });

        settingsPage.openProfileMenu();
        appPage.clickStageOutside();
        settingsPage.verifyProfile({ menuOpen: false });

        settingsPage.openNewProfileModal();
        modalPage.verifyOpen('New Journal Profile');
        modalPage.fillProfile('   ', '💼');
        modalPage.submit();
        modalPage.verifyError('Enter a profile name.');

        modalPage.fillProfile(bizName, '💼');
        modalPage.submit();
        modalPage.verifyClosed();
        settingsPage.verifyProfile({ label: bizName });
        todayPage.verifyEmptyBanner(true);

        todayPage.openModal('task');
        modalPage.fillTask({ title: 'Business invoice' });
        modalPage.submit();
        todayPage.verifySection('tasks', { text: 'Business invoice' });

        settingsPage.openNewProfileModal();
        modalPage.fillProfile(bizName);
        modalPage.submit();
        settingsPage.openProfileMenu();
        settingsPage.verifyProfile({ optionId: `${bizSlug}-2` });
        appPage.clickStageOutside();

        settingsPage.openNewProfileModal();
        modalPage.fillProfile('!!!');
        modalPage.submit();
        settingsPage.openProfileMenu();
        settingsPage.verifyProfile({ optionId: 'journal' });
        appPage.clickStageOutside();

        settingsPage.switchProfile(bizSlug);
        todayPage.verifySection('tasks', { text: 'Business invoice' });
        settingsPage.clearWorkspaceData();
        appPage.answerQuestion('yes');
        todayPage.verifyEmptyBanner(true);

        cy.reload();
        settingsPage.openProfileMenu();
        settingsPage.verifyProfile({ optionId: bizSlug });
        settingsPage.verifyProfile({ optionId: `${bizSlug}-2` });
        settingsPage.verifyProfile({ optionId: 'journal' });
    });

    /**
     * Test Description: Handles missing workspace cookie, unknown external workspace cookie, legacy profiles without icons, and partial workspace metadata.
     */
    it('Handles default cookie, external cookie, and partial localStorage metadata', TEST_TAG_REGRESSION, () => {
        const extWs = `ext-${Cypress._.random(1_000_000)}`;
        cy.clearCookie('workspace');
        appPage.visit('/');
        settingsPage.verifyProfile({ label: 'Personal Journal' });

        cy.window().then((win) => {
            win.localStorage.setItem('daybook:profiles', JSON.stringify([{ id: 'saved-one', name: 'Saved' }]));
            win.localStorage.setItem(`daybook:meta:${extWs}`, JSON.stringify({}));
            win.localStorage.setItem('daybook:theme', 'midnight');
            win.localStorage.setItem('daybook:bookmark', 'none');
        });
        cy.setCookie('workspace', extWs);
        cy.reload();
        settingsPage.verifyProfile({ label: 'Personal Journal' });
        settingsPage.verifyTheme('midnight', 'Midnight');
        settingsPage.openProfileMenu();
        settingsPage.verifyProfile({ optionId: 'saved-one' });
        appPage.clickStageOutside();

        seedAccount('Wallet', 50_000).then(({ id: walletId }) => {
            const waitAccounts = watchRequest('GET', '/api/accounts', 'walletLoad');
            cy.reload();
            waitAccounts();
            todayPage.openModal('tx');
            modalPage.fillTransaction({ amount: '10', account: walletId, note: `Coffee ${TODAY}` });
            modalPage.submit();
            todayPage.verifyKpis({ spent: '₹10.00', received: '₹0.00' });
        });
    });
});
