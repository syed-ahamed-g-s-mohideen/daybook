import { TasksPage } from '@pw/pages/tasksPage/tasksPage';
import { expect, test } from '@pw/fixtures/test';

// Test Description: a task with a due date and priority is added via the modal and appears on Today.
test('a task can be added', { tag: '@smoke' }, async ({ page }) => {
    const tasks = new TasksPage(page);
    await tasks.open();

    await tasks.addTask({ title: 'Book the tickets', priority: 'high', due: '2026-06-20' });
    await tasks.addTask({ title: 'Pack' });

    await tasks.verifyPriority('Book the tickets', 'High');
    await tasks.verifyPriority('Pack', 'Normal');
    expect(await page.evaluate(() => document.querySelectorAll('[data-test="task-row"]').length)).toBe(2);
});

// Test Description: ticking a task marks it done, persists across reload, and can be unticked.
test('tasks can be marked done and reopened', { tag: '@smoke' }, async ({ page, api }) => {
    await api.add('todos', { title: 'Alpha', priority: 'normal', done: false });
    await api.add('todos', { title: 'Bravo', priority: 'normal', done: false });
    const tasks = new TasksPage(page);
    await tasks.open();

    await tasks.toggle('Alpha');
    await tasks.verifyChecked('Alpha', true);

    await page.reload();
    await tasks.verifyChecked('Alpha', true);
    await tasks.verifyChecked('Bravo', false);

    await tasks.toggle('Alpha');
    await tasks.verifyChecked('Alpha', false);
});

// Test Description: editing a task updates its title and priority through the modal.
test('a task can be edited', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('todos', { title: 'Draft notes', priority: 'low', done: false });
    const tasks = new TasksPage(page);
    await tasks.open();

    await tasks.editTask('Draft notes', { title: 'Publish notes', priority: 'high' });

    await tasks.verifyPriority('Publish notes', 'High');
    await expect(tasks.selectors.row('Draft notes')).toHaveCount(0);
});

// Test Description: deleting the last task shows the empty message and removes it from storage.
test('a task can be deleted', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('todos', { title: 'Old task', priority: 'low', done: false });
    const tasks = new TasksPage(page);
    await tasks.open();

    await tasks.deleteTask('Old task');

    await tasks.verifyEmpty();
    expect(await api.list('todos')).toEqual([]);
});

// Test Description: a title containing only spaces is refused by the API and keeps the modal open.
test('a blank title is refused', { tag: '@regression' }, async ({ page }) => {
    const tasks = new TasksPage(page);
    await tasks.open();

    await tasks.addTask({ title: '   ' });

    await expect(tasks.selectors.modalError).toContainText('title:');
    await expect(tasks.selectors.modal).toBeVisible();
    await tasks.verifyCount(0);
});
