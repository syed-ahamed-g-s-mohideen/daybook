import '@cypress/code-coverage/support';

beforeEach('Use a workspace of its own', () => {
    cy.setCookie('workspace', `cy-${Date.now()}-${Cypress._.random(1_000_000)}`);
});
