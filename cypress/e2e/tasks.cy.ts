import modalPage from '@support/pages/modalPage/modalPage';
import tasksPage from '@support/pages/tasksPage/tasksPage';
import { seed } from '@support/utils/api';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Tasks', () => {
    /**
     * Test Description: Adds a task without a due date, verifies priority ordering, toggles completion, edits, and deletes it.
     */
    it('Adds, orders by priority, toggles, edits, and deletes tasks', TEST_TAG_SMOKE, () => {
        seed('todos', { title: 'Done item', priority: 'low', done: true });
        seed('todos', { title: 'Open high', priority: 'high', done: false });

        tasksPage.open();
        tasksPage.verifyTasks({ order: ['Open high', 'Done item'] });

        tasksPage.openModal();
        modalPage.fillTask({ title: 'Call dentist', priority: 'normal' });
        modalPage.clearCalendarDate('taskDue');
        modalPage.verifyTaskDueLabel('Optional date');
        modalPage.submit();
        tasksPage.verifyTasks({ text: 'Call dentist' });

        cy.request('/api/todos').then(({ body }) => {
            const task = body.find((t: { title: string }) => t.title === 'Call dentist');
            tasksPage.toggle(task.id);
            tasksPage.edit(task.id);
            modalPage.verifyOpen('Edit Task');
            modalPage.fillTask({ title: 'Updated task', priority: 'high' });
            modalPage.submit();
            modalPage.verifyClosed();
            tasksPage.verifyTasks({ text: 'Updated task' });

            tasksPage.delete(task.id);
            tasksPage.verifyTasks({ count: 2 });
        });
    });

    /**
     * Test Description: Persists task priority edits, completion state, and cleared due dates across a browser reload.
     */
    it('Persists task edits, completion, and cleared due date across reload', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'Review budget', priority: 'low', done: false, due: '2026-01-20' });
        seed('todos', { title: 'Pay taxes', priority: 'high', done: false });

        tasksPage.open();
        tasksPage.verifyTasks({ order: ['Pay taxes', 'Review budget'] });

        cy.request('/api/todos').then(({ body }) => {
            const budget = body.find((t: { title: string }) => t.title === 'Review budget');
            tasksPage.toggle(budget.id);
            tasksPage.edit(budget.id);
            modalPage.fillTask({ title: 'Budget reviewed', priority: 'normal' });
            modalPage.clearCalendarDate('taskDue');
            modalPage.verifyTaskDueLabel('Optional date');
            modalPage.submit();
            modalPage.verifyClosed();
        });

        cy.reload();
        tasksPage.verifyTasks({ order: ['Pay taxes', 'Budget reviewed'] });
    });
});
