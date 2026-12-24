import { TasksPage } from '@pw/pages/tasksPage/tasksPage';
import { expect, test } from '@pw/fixtures/test';

// Test Description: a task with a due date and priority is added and the form clears.
test('a task can be added', { tag: '@smoke' }, async ({ page }) => {
    const tasks = new TasksPage(page);
    await tasks.open();

    await tasks.addTask({ title: 'Book the tickets', due: '2026-06-20', priority: 'high' });
    await expect(tasks.selectors.titleInput).toHaveValue('');
    await tasks.addTask({ title: 'Pack' });

    await expect(tasks.selectors.row('Book the tickets')).toContainText('2026-06-20high');
    await expect(tasks.selectors.row('Pack')).toContainText('normal');
    await expect(tasks.selectors.titleInput).toHaveValue('');
});

// Test Description: ticking marks a task done, the filters follow and it survives a reload.
test('done and open tasks can be told apart', { tag: '@smoke' }, async ({ page, api }) => {
    await api.add('todos', { title: 'Alpha', priority: 'normal', done: false });
    await api.add('todos', { title: 'Bravo', priority: 'normal', done: false });
    const tasks = new TasksPage(page);
    await tasks.open();

    await tasks.toggle('Alpha');
    await expect(tasks.selectors.checkbox('Alpha')).toBeChecked();

    await tasks.show('Open');
    await tasks.verifyTitles(['Bravo']);
    await tasks.show('Done');
    await tasks.verifyTitles(['Alpha']);
    await expect(tasks.selectors.filter('Done')).toHaveAttribute('aria-pressed', 'true');

    await page.reload();
    await expect(tasks.selectors.checkbox('Alpha')).toBeChecked();

    await tasks.toggle('Alpha');
    await tasks.show('Open');
    await tasks.verifyTitles(['Alpha', 'Bravo']);
});

// Test Description: deleting the last task leaves a message.
test('a task can be deleted', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('todos', { title: 'Old task', priority: 'low', done: false });
    const tasks = new TasksPage(page);
    await tasks.open();

    await tasks.deleteTask('Old task');

    await expect(tasks.selectors.empty).toHaveText('No tasks to show.');
    expect(await api.list('todos')).toEqual([]);
});

// Test Description: a title of spaces passes the browser's check and is refused by the API.
test('a blank title is refused', { tag: '@regression' }, async ({ page }) => {
    const tasks = new TasksPage(page);
    await tasks.open();

    await tasks.addTask({ title: '   ' });

    await expect(tasks.selectors.error).toContainText('title:');
    await expect(tasks.selectors.rows).toHaveCount(0);
});
