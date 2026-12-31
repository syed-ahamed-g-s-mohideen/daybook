import appPage from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import tasksPage from '@support/pages/tasksPage/tasksPage';
import todayPage from '@support/pages/todayPage/todayPage';
import { seed } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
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

    /**
     * Test Description: Adds twelve tasks, ticks and deletes the twelfth, and reads its due date, on a computer, a tablet and a phone.
     */
    it('Reaches every one of twelve tasks', TEST_TAG_SMOKE, () => {
        for (let day = 10; day < 21; day++) {
            seed('todos', { title: `Task ${day}`, due: `2026-01-${day}`, priority: 'normal', done: false });
        }
        seed('todos', { title: 'The twelfth', due: '2026-01-21', priority: 'normal', done: false }).then(({ id }) => {
            tasksPage.open();
            appPage.verifyChapter('today', 'Today');
            tasksPage.verifyTasks({ count: 12, text: ['Late, due 2026-01-10', 'Due 2026-01-15', 'Due 2026-01-21'] });

            tasksPage.toggle(id);
            tasksPage.filter('done');
            tasksPage.verifyTasks({ order: ['The twelfth'], dues: ['Due 2026-01-21'] });

            cy.viewport(768, 1024);
            tasksPage.verifyTasks({ order: ['The twelfth'] });
            cy.viewport(390, 844);
            tasksPage.filter('all');
            tasksPage.verifyTasks({ count: 12 });
            tasksPage.delete(id);
            tasksPage.verifyTasks({ count: 11 });
        });
    });

    /**
     * Test Description: Shows all, open and done tasks by the filter, and says so when there is none to show.
     */
    it('Filters by open and done', TEST_TAG_REGRESSION, () => {
        tasksPage.open();
        tasksPage.verifyTasks({ text: ['No open tasks', 'Nothing is done yet.'] });

        seed('todos', { title: 'Still to do', priority: 'low', done: false });
        seed('todos', { title: 'Finished', priority: 'high', done: true });
        cy.reload();
        tasksPage.verifyTasks({ order: ['Still to do', 'Finished'] });

        tasksPage.filter('open');
        tasksPage.verifyTasks({ order: ['Still to do'] });
        tasksPage.filter('done');
        tasksPage.verifyTasks({ order: ['Finished'] });
        tasksPage.filter('all');
        tasksPage.verifyTasks({ count: 2 });
    });

    /**
     * Test Description: Lists only what is due by today on the first page, and turns to the full list and back by the button, the pager and the browser.
     */
    it('Shows the due tasks on Today and all of them behind it', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'Late one', due: '2026-01-14', priority: 'low', done: false });
        seed('todos', { title: 'Today one', due: TODAY, priority: 'low', done: false });
        seed('todos', { title: 'Ticked today', due: TODAY, priority: 'low', done: true });
        seed('todos', { title: 'Ticked before', due: '2026-01-14', priority: 'low', done: true });
        seed('todos', { title: 'Tomorrow', due: '2026-01-16', priority: 'high', done: false });
        seed('todos', { title: 'Some day', priority: 'high', done: false });
        todayPage.open();
        todayPage.verifySection('tasks', { count: 3, text: ['Late one', 'Today one', 'Ticked today', 'See all 6'] });

        todayPage.seeAllTasks();
        cy.location('hash').should('eq', '#/tasks');
        tasksPage.verifyTasks({ count: 6 });

        cy.go('back');
        todayPage.verifySection('tasks', { count: 3 });
    });

    /**
     * Test Description: Puts tasks of one priority in the order of their dates, with those without a date last.
     */
    it('Orders tasks of one priority by date', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'No date', priority: 'low', done: false });
        seed('todos', { title: 'Later', due: '2026-02-01', priority: 'low', done: false });
        seed('todos', { title: 'Sooner', due: '2026-01-20', priority: 'low', done: false });
        seed('todos', { title: 'No date either', priority: 'low', done: false });
        tasksPage.open();

        tasksPage.verifyTasks({ order: ['Sooner', 'Later', 'No date', 'No date either'] });
    });

    /**
     * Test Description: Turns to the To-do page on the back of the notebook and verifies that the address stays with the front.
     */
    it('Shows every task on the back of the notebook too', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'Some day', priority: 'low', done: false });
        cy.viewport(768, 1024);
        appPage.visit('/schedule');
        appPage.flipPad('right');
        appPage.goTo('today', 'pad');
        appPage.verifyPadBack(true, 'Today');

        todayPage.seeAllTasks();
        tasksPage.verifyTasks({ order: ['Some day'] });
        cy.location('hash').should('eq', '#/schedule');
    });
});
