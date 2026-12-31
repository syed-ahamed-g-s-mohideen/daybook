import '@cypress/code-coverage/support';

import { NOW } from './utils/dates';

beforeEach('Use a workspace of its own, on a fixed date', () => {
    cy.viewport(1280, 800);
    cy.setCookie('workspace', `cy-${Date.now()}-${Cypress._.random(1_000_000)}`);
    cy.clock(NOW, ['Date']);
});
