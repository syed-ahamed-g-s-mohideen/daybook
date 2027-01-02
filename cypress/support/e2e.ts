import '@cypress/code-coverage/support';

import { NOW } from './utils/dates';
import { ADMIN } from '../../tests/admin';

beforeEach('Use a workspace of its own, on a fixed date', () => {
    cy.viewport(1280, 800);
    cy.setCookie('workspace', `cy-${Date.now()}-${Cypress._.random(1_000_000)}`);
    cy.clock(NOW, ['Date']);
    // The session cookie that this sets goes with the page and with every later request.
    cy.request('POST', '/api/auth/login', ADMIN);
});
