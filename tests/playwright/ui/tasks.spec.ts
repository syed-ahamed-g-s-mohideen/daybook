import { TasksPage } from '@pw/pages/tasksPage/tasksPage';
import { expect, test } from '@pw/fixtures/test';
import { TODAY } from '@pw/utils/testData';

// Test Description: a new task shows on Today.
test('a task can be added', { tag: '@smoke' }, async ({ page, api }) => {
    const tasks = new TasksPage(page);
    await tasks.visit('/tasks');

    await tasks.addTask({ title: 'Book the tickets', priority: 'high', due: '2026-06-20' });
    await tasks.addTask({ title: 'Pack' });

    await tasks.checkTasks({ count: 2 });
    await tasks.checkTask('Book the tickets', { done: false, priority: 'High', due: 'Due 2026-06-20' });
    await tasks.checkTask('Pack', { done: false, priority: 'Normal', due: `Due ${TODAY}` });
    expect(await api.list('todos')).toMatchObject([
        { title: 'Book the tickets', priority: 'high', due: '2026-06-20' },
        { title: 'Pack', priority: 'normal' },
    ]);
});

// Test Description: a tick survives a reload and can be undone.
test('tasks can be marked done and reopened', { tag: '@smoke' }, async ({ page, api }) => {
    await api.add('todos', { title: 'Alpha', priority: 'normal', done: false });
    await api.add('todos', { title: 'Bravo', priority: 'normal', done: false });
    const tasks = new TasksPage(page);
    await tasks.visit('/tasks');

    await tasks.configureTasks({ tick: ['Alpha'] });

    await page.reload();
    await tasks.checkTask('Alpha', { done: true });
    await tasks.checkTask('Bravo', { done: false });

    await tasks.configureTasks({ untick: ['Alpha'] });
    expect((await api.list('todos')).map((todo) => todo.done)).toEqual([false, false]);
});

// Test Description: editing a task updates its title and priority through the modal.
test('a task can be edited', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('todos', { title: 'Draft notes', priority: 'low', due: '2026-06-20', done: false });
    const tasks = new TasksPage(page);
    await tasks.visit('/tasks');

    await tasks.editTask('Draft notes', { title: 'Publish notes', priority: 'high', due: '' });

    await tasks.checkTasks({ order: ['Publish notes'] });
    await tasks.checkTask('Publish notes', { priority: 'High', due: null });
});

// Test Description: deleting the last task shows the empty text.
test('a task can be deleted', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('todos', { title: 'Old task', priority: 'low', done: false });
    const tasks = new TasksPage(page);
    await tasks.visit('/tasks');

    await tasks.configureTasks({ remove: ['Old task'] });

    await tasks.checkTasks({ count: 0, text: 'No open tasks' });
    expect(await api.list('todos')).toEqual([]);
});

// Test Description: a title of spaces is refused.
test('a blank title is refused', { tag: '@regression' }, async ({ page, api }) => {
    const tasks = new TasksPage(page);
    await tasks.visit('/tasks');

    await tasks.addTask({ title: '   ' }, { submit: { heading: 'New Task', error: 'title:' } });
    await tasks.modal.checkTaskForm({ title: '   ' });
    await tasks.checkTasks({ count: 0 });
    expect(await api.list('todos')).toEqual([]);
});
