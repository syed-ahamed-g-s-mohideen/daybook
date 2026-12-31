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
