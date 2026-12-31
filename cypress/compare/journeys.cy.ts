// The same ten journeys as in tests/playwright/compare and tests/selenium/compare, to compare the three tools. No page
// objects and no shortcuts through the API, so that each file shows what the tool itself asks for.
/**
 * Finds an element by its test name.
 * @param name - Value of the data-test attribute.
 * @returns The element.
 */
const byTest = (name: string) => cy.get(`[data-test="${name}"]`);
/**
 * Finds an element by its label.
 * @param label - The aria-label.
 * @returns The element.
 */
const byLabel = (label: string) => cy.get(`[aria-label="${label}"]`);
/**
 * Presses the button that saves the open dialog.
 * @returns The click.
 */
const save = () => byTest('modal-submit').click();

/**
 * Adds a task and waits until it is listed.
 * @param title - Its title.
 */
function addTask(title: string) {
    byTest('open-task-modal').click();
    byTest('task-title').clear();
    byTest('task-title').type(title);
    save();
    cy.contains('[data-test="task-row"]', title).should('be.visible');
}

/**
 * Adds a note and waits until it is on the page.
 * @param title - Its title.
 */
function addNote(title: string) {
    byTest('open-note-modal').click();
    byTest('note-title').clear();
    byTest('note-title').type(title);
    save();
    cy.contains('[data-test="sticky-note"]', title).should('be.visible');
}

Cypress._.times(Number(Cypress.expose('repeat') ?? 1), (round) => {
    describe(`Round ${round + 1}`, () => {
        beforeEach(() => {
            cy.setCookie('workspace', `compare-${crypto.randomUUID()}`);
        });

        it('a task can be added', () => {
            cy.visit('/#/tasks');
            addTask('Pay the bill');
            byTest('task-row').should('have.length', 1);
        });

        it('a ticked task stays ticked', () => {
            cy.visit('/#/tasks');
            addTask('Pay the bill');
            cy.contains('[data-test="task-row"]', 'Pay the bill').find('input').click();
            cy.contains('[data-test="task-row"]', 'Pay the bill').find('input').should('be.checked');
            cy.reload();
            cy.contains('[data-test="task-row"]', 'Pay the bill').find('input').should('be.checked');
        });

        it('a task can be edited', () => {
            cy.visit('/#/tasks');
            addTask('Pay the bill');
            byLabel('Edit Pay the bill').click();
            byTest('task-title').clear();
            byTest('task-title').type('Pay the rent');
            save();
            byTest('task-row').should('contain.text', 'Pay the rent');
        });

        it('a task can be deleted', () => {
            cy.visit('/#/tasks');
            addTask('Pay the bill');
            byLabel('Delete Pay the bill').click();
            byTest('task-row').should('not.exist');
        });

        it('a note can be added', () => {
            cy.visit('/#/notes');
            addNote('Recipe');
            byTest('sticky-note').should('have.length', 1);
        });

        it('a pinned note stays pinned', () => {
            cy.visit('/#/notes');
            addNote('Recipe');
            byLabel('Pin Recipe').click();
            byTest('pinned-notes-zone').should('contain.text', 'Recipe');
            cy.reload();
            byTest('pinned-notes-zone').should('contain.text', 'Recipe');
        });

        it('notes can be searched', () => {
            cy.visit('/#/notes');
            addNote('Recipe');
            addNote('Garden');
            byTest('note-search').type('gard');
            byTest('sticky-note').should('have.length', 1).and('contain.text', 'Garden');
        });

        it('a checklist counts what is done', () => {
            cy.visit('/#/checklists');
            cy.get('[data-test="checklist-form"] [name="name"]').type('Packing');
            cy.get('[data-test="checklist-form"] [data-test="save"]').click();
            for (const item of ['Tent', 'Torch']) {
                cy.get('[data-test="item-form"] [name="text"]').type(item);
                cy.get('[data-test="item-form"] [data-test="save"]').click();
                cy.contains('[data-test="checklist"] label', item).should('be.visible');
            }
            cy.contains('[data-test="checklist"] label', 'Tent').click();
            byTest('progress').should('have.text', '1 of 2 done');
        });

        it('an event shows in the coming days', () => {
            cy.visit('/#/schedule');
            byTest('schedule-new-event').click();
            byTest('event-title').type('Dentist');
            save();
            byTest('agenda-row').should('contain.text', 'Dentist');
        });

        it('an expense shows in the list', () => {
            cy.visit('/#/money');
            byTest('money-new-tx').click();
            byTest('tx-amount').type('250');
            byTest('custom-account-name').type('Cash');
            byTest('tx-note').type('Lunch');
            save();
            byTest('ledger-row').should('contain.text', 'Lunch').and('contain.text', '250.00');
        });
    });
});
