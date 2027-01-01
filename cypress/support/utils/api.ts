import { TODAY } from './dates';

/**
 * Adds one item to the test's workspace without going through the pages.
 * @param list - List to add to, such as "todos".
 * @param body - The new item. Amounts are in hundredths.
 * @returns The saved item, with its id.
 */
export function seed(list: string, body: object): Cypress.Chainable<{ id: string }> {
    return cy.request('POST', `/api/${list}`, body).its('body');
}

/**
 * Adds a bank account through the API.
 * @param name - Name of the account.
 * @param opening - Opening balance in hundredths.
 * @returns The saved account.
 */
export function seedAccount(name: string, opening = 0) {
    return seed('accounts', { name, type: 'bank', opening }); // opening is in hundredths
}

/**
 * Removes every recurring payment but the named ones, without going through the pages.
 * @param names - Payments to keep.
 */
export function keepBills(names: string[]) {
    cy.request<{ id: string; name: string }[]>('/api/recurring').then(({ body }) => {
        body.filter((rule) => !names.includes(rule.name)).forEach(({ id }) => {
            cy.request('DELETE', `/api/recurring/${id}`);
        });
    });
}

/**
 * Fills the test's workspace with the sample data of the fixed day.
 */
export function loadSample() {
    cy.request('POST', `/api/data/sample?date=${TODAY}`);
}
