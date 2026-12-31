import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

// The same ten journeys as in cypress/compare and tests/selenium/compare, to compare the three tools. No page objects
// and no shortcuts through the API, so that each file shows what the tool itself asks for.
/**
 * Finds an element by its test name.
 * @param page - The page.
 * @param name - Value of the data-test attribute.
 * @returns The element.
 */
const byTest = (page: Page, name: string) => page.locator(`[data-test="${name}"]`);
/**
 * Presses the button that saves the open dialog.
 * @param page - The page.
 * @returns Resolves after the click.
 */
const save = (page: Page) => byTest(page, 'modal-submit').click();

/**
 * Adds a task and waits until it is listed.
 * @param page - The page.
 * @param title - Its title.
 */
async function addTask(page: Page, title: string) {
    await byTest(page, 'open-task-modal').click();
    await byTest(page, 'task-title').fill(title);
    await save(page);
    await expect(byTest(page, 'task-row').filter({ hasText: title })).toBeVisible();
}

/**
 * Adds a note and waits until it is on the page.
 * @param page - The page.
 * @param title - Its title.
 */
async function addNote(page: Page, title: string) {
    await byTest(page, 'open-note-modal').click();
    await byTest(page, 'note-title').fill(title);
    await save(page);
    await expect(byTest(page, 'sticky-note').filter({ hasText: title })).toBeVisible();
}

test.beforeEach(({ context }) =>
    context.addCookies([{ name: 'workspace', value: `compare-${randomUUID()}`, domain: 'localhost', path: '/' }]),
);

test('a task can be added', async ({ page }) => {
    await page.goto('/#/tasks');
    await addTask(page, 'Pay the bill');
    await expect(byTest(page, 'task-row')).toHaveCount(1);
});

test('a ticked task stays ticked', async ({ page }) => {
    await page.goto('/#/tasks');
    await addTask(page, 'Pay the bill');
    await page.getByRole('checkbox', { name: 'Pay the bill' }).click();
    await expect(page.getByRole('checkbox', { name: 'Pay the bill' })).toBeChecked();
    await page.reload();
    await expect(page.getByRole('checkbox', { name: 'Pay the bill' })).toBeChecked();
});

test('a task can be edited', async ({ page }) => {
    await page.goto('/#/tasks');
    await addTask(page, 'Pay the bill');
    await page.getByRole('button', { name: 'Edit Pay the bill' }).click();
    await byTest(page, 'task-title').fill('Pay the rent');
    await save(page);
    await expect(byTest(page, 'task-row')).toContainText('Pay the rent');
});

test('a task can be deleted', async ({ page }) => {
    await page.goto('/#/tasks');
    await addTask(page, 'Pay the bill');
    await page.getByRole('button', { name: 'Delete Pay the bill' }).click();
    await expect(byTest(page, 'task-row')).toHaveCount(0);
});

test('a note can be added', async ({ page }) => {
    await page.goto('/#/notes');
    await addNote(page, 'Recipe');
    await expect(byTest(page, 'sticky-note')).toHaveCount(1);
});

test('a pinned note stays pinned', async ({ page }) => {
    await page.goto('/#/notes');
    await addNote(page, 'Recipe');
    await page.getByRole('button', { name: 'Pin Recipe', exact: true }).click();
    await expect(byTest(page, 'pinned-notes-zone')).toContainText('Recipe');
    await page.reload();
    await expect(byTest(page, 'pinned-notes-zone')).toContainText('Recipe');
});

test('notes can be searched', async ({ page }) => {
    await page.goto('/#/notes');
    await addNote(page, 'Recipe');
    await addNote(page, 'Garden');
    await byTest(page, 'note-search').fill('gard');
    await expect(byTest(page, 'sticky-note')).toHaveCount(1);
    await expect(byTest(page, 'sticky-note')).toContainText('Garden');
});

test('a checklist counts what is done', async ({ page }) => {
    await page.goto('/#/checklists');
    await page.locator('[data-test="checklist-form"] [name="name"]').fill('Packing');
    await page.locator('[data-test="checklist-form"] [data-test="save"]').click();
    for (const item of ['Tent', 'Torch']) {
        await page.locator('[data-test="item-form"] [name="text"]').fill(item);
        await page.locator('[data-test="item-form"] [data-test="save"]').click();
        await expect(page.getByRole('checkbox', { name: item })).toBeVisible();
    }
    await page.getByRole('checkbox', { name: 'Tent' }).click();
    await expect(byTest(page, 'progress')).toHaveText('1 of 2 done');
});

test('an event shows in the coming days', async ({ page }) => {
    await page.goto('/#/schedule');
    await byTest(page, 'schedule-new-event').click();
    await byTest(page, 'event-title').fill('Dentist');
    await save(page);
    await expect(byTest(page, 'agenda-row')).toContainText('Dentist');
});

test('an expense shows in the list', async ({ page }) => {
    await page.goto('/#/money');
    await byTest(page, 'money-new-tx').click();
    await byTest(page, 'tx-amount').fill('250');
    await byTest(page, 'custom-account-name').fill('Cash');
    await byTest(page, 'tx-note').fill('Lunch');
    await save(page);
    await expect(byTest(page, 'ledger-row')).toContainText('Lunch');
    await expect(byTest(page, 'ledger-row')).toContainText('250.00');
});
