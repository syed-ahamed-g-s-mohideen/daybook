import tasksPage from '@support/pages/tasksPage/tasksPage';
import { seed } from '@support/utils/api';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Account profiles', () => {
    /**
     * Test Description: Creates separate account profiles and verifies each keeps completely independent data.
     */
    it('Switches between isolated account profiles', TEST_TAG_SMOKE, () => {
        const work = `Business ${Cypress._.random(1_000_000)}`;
        seed('todos', { title: 'Personal task', priority: 'normal', done: false });

        tasksPage.open();
        tasksPage.verifyTasks(['Personal task']);

        // --- Step 1: Open creator, cancel, then reject blank input ---
        cy.get('[data-test=new-workspace]').click();
        cy.contains('[data-test=workspace-form] button', 'Cancel').click();
        cy.get('[data-test=workspace-form]').should('not.exist');

        cy.get('[data-test=new-workspace]').click();
        cy.get('[data-test=workspace-name]').type('   ');
        cy.get('[data-test=workspace-create]').click();
        cy.get('[data-test=workspace-form]').should('exist');

        // --- Step 2: Create a separate profile and verify it starts empty ---
        cy.get('[data-test=workspace-name]').clear();
        cy.get('[data-test=workspace-name]').type(work);
        cy.get('[data-test=workspace-create]').click();
        tasksPage.verifyNoTasks();

        tasksPage.add({ title: 'Business invoice' });
        tasksPage.verifyTasks(['Business invoice']);

        // --- Step 3: Switch back to Personal and verify its own data stays intact ---
        cy.get('[data-test=workspace-select]').select('Personal');
        tasksPage.verifyTasks(['Personal task']);

        // --- Step 4: Duplicate and symbol-only names still generate unique valid slugs ---
        cy.get('[data-test=new-workspace]').click();
        cy.get('[data-test=workspace-name]').type(work);
        cy.get('[data-test=workspace-create]').click();
        tasksPage.verifyNoTasks();

        cy.get('[data-test=new-workspace]').click();
        cy.get('[data-test=workspace-name]').type('!!!');
        cy.get('[data-test=workspace-create]').click();
        tasksPage.verifyNoTasks();

        // --- Step 5: Saved profiles survive a reload ---
        cy.reload();
        cy.get('[data-test=workspace-select] option').should('have.length', 4);
    });

    /**
     * Test Description: Falls back to the default workspace when no workspace cookie is set and keeps unknown cookies selectable.
     */
    it('Handles missing or external workspace cookies cleanly', TEST_TAG_REGRESSION, () => {
        cy.clearCookie('workspace');
        cy.visit('/#/tasks');
        cy.get('[data-test=workspace-select]').should('have.value', 'default');

        cy.window().then((win) => {
            win.localStorage.setItem('daybook:profiles', JSON.stringify([{ id: 'saved-one', name: 'Saved' }]));
        });
        cy.setCookie('workspace', 'external-ws');
        cy.reload();
        cy.get('[data-test=workspace-select]').should('have.value', 'external-ws');
    });
});
