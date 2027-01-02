import appPage from '@support/pages/appPage/appPage';
import tasksPage from '@support/pages/tasksPage/tasksPage';
import todayPage from '@support/pages/todayPage/todayPage';
import { seed } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Tasks', () => {
    /**
     * Test Description: Priority order, completion, edit and delete.
     */
    it('Adds, orders by priority, toggles, edits, and deletes tasks', TEST_TAG_SMOKE, () => {
        seed('todos', { title: 'Done item', priority: 'low', done: true });
        seed('todos', { title: 'Open high', priority: 'high', done: false });

        appPage.visit('/tasks');
        tasksPage.checkTasks({ order: ['Open high', 'Done item'] });

        tasksPage.addTask({ title: 'Call dentist', priority: 'normal', due: '' });
        tasksPage.checkTasks({ order: ['Open high', 'Call dentist', 'Done item'] });
        tasksPage.checkTask('Call dentist', { priority: 'Normal', done: false, due: null });

        tasksPage.configureTasks({ tick: ['Call dentist'] });
        tasksPage.editTask('Call dentist', { title: 'Updated task', priority: 'high' });
        tasksPage.checkTask('Updated task', { priority: 'High', done: true });

        tasksPage.configureTasks({ remove: ['Updated task'] });
        tasksPage.checkTasks({ order: ['Open high', 'Done item'] });
    });

    it('Persists task edits, completion, and cleared due date across reload', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'Review budget', priority: 'low', done: false, due: '2026-01-20' });
        seed('todos', { title: 'Pay taxes', priority: 'high', done: false });

        appPage.visit('/tasks');
        tasksPage.checkTasks({ order: ['Pay taxes', 'Review budget'] });

        tasksPage.checkTask('Review budget', { priority: 'Low', done: false, due: 'Due 2026-01-20' });
        tasksPage.configureTasks({ tick: ['Review budget'] });
        tasksPage.editTask('Review budget', { title: 'Budget reviewed', priority: 'normal', due: '' });

        cy.reload();
        tasksPage.checkTasks({ order: ['Pay taxes', 'Budget reviewed'] });
        tasksPage.checkTask('Budget reviewed', { priority: 'Normal', done: true, due: null });
    });

    /**
     * Test Description: Reaches the twelfth task on each viewport.
     */
    it('Reaches every one of twelve tasks', TEST_TAG_SMOKE, () => {
        for (let day = 10; day < 21; day++) {
            seed('todos', { title: `Task ${day}`, due: `2026-01-${day}`, priority: 'normal', done: false });
        }
        seed('todos', { title: 'The twelfth', due: '2026-01-21', priority: 'normal', done: false });

        appPage.visit('/tasks');
        appPage.checkChapter('today', 'Today');
        // A computer holds all twelve on one spread.
        tasksPage.checkTasks({ count: 12, text: ['Late, due 2026-01-10', 'Due 2026-01-15', 'Due 2026-01-21'] });

        // The ticked task goes on to the list of done ones, after the open ones.
        tasksPage.configureTasks({ tick: ['The twelfth'], isSaved: false });
        tasksPage.configureTasks({ filter: 'done' });
        tasksPage.checkTasks({ order: ['The twelfth'], dues: ['Due 2026-01-21'] });

        cy.viewport(768, 1024);
        appPage.checkBook({ mode: 'tablet' });
        tasksPage.checkTasks({ order: ['The twelfth'] });
        cy.viewport(390, 844);
        appPage.checkBook({ mode: 'phone' });
        tasksPage.configureTasks({ filter: 'all' });
        // The phone writes the open tasks seven to a page, and the done ones on a page after them.
        tasksPage.checkTasks({ count: 7, text: 'Due 2026-01-16' });
        appPage.turnBook({ spreads: 1 });
        tasksPage.checkTasks({ count: 4, text: 'Due 2026-01-20' });
        appPage.turnBook({ spreads: 1 });
        tasksPage.checkTasks({ order: ['The twelfth'] });
        tasksPage.configureTasks({ remove: ['The twelfth'] });
        tasksPage.checkTasks({ count: 0 });
        appPage.turnBook({ spreads: -1 });
        tasksPage.checkTasks({ count: 4 });
    });

    /**
     * Test Description: Filters show all, open or done, or say none.
     */
    it('Filters by open and done', TEST_TAG_REGRESSION, () => {
        appPage.visit('/tasks');
        tasksPage.checkTasks({ text: ['No open tasks', 'Nothing is done yet.'] });

        seed('todos', { title: 'Still to do', priority: 'low', done: false });
        seed('todos', { title: 'Finished', priority: 'high', done: true });
        cy.reload();
        tasksPage.checkTasks({ order: ['Still to do', 'Finished'] });

        tasksPage.configureTasks({ filter: 'open' });
        tasksPage.checkTasks({ order: ['Still to do'] });
        tasksPage.configureTasks({ filter: 'done' });
        tasksPage.checkTasks({ order: ['Finished'] });
        tasksPage.configureTasks({ filter: 'all' });
        tasksPage.checkTasks({ count: 2 });
    });

    /**
     * Test Description: Today lists due tasks; the full list is a page away.
     */
    it('Shows the due tasks on Today and all of them behind it', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'Late one', due: '2026-01-14', priority: 'low', done: false });
        seed('todos', { title: 'Today one', due: TODAY, priority: 'low', done: false });
        seed('todos', { title: 'Ticked today', due: TODAY, priority: 'low', done: true });
        seed('todos', { title: 'Ticked before', due: '2026-01-14', priority: 'low', done: true });
        seed('todos', { title: 'Tomorrow', due: '2026-01-16', priority: 'high', done: false });
        seed('todos', { title: 'Some day', priority: 'high', done: false });
        appPage.visit('/');
        todayPage.checkSection('tasks', { count: 3, text: ['Late one', 'Today one', 'Ticked today', 'See all 6'] });

        todayPage.configureToday({ seeAllTasks: true });
        cy.location('hash').should('eq', '#/tasks');
        tasksPage.checkTasks({ count: 6 });

        cy.go('back');
        todayPage.checkSection('tasks', { count: 3 });
    });

    /**
     * Test Description: Same priority sorts by date, undated last.
     */
    it('Orders tasks of one priority by date', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'No date', priority: 'low', done: false });
        seed('todos', { title: 'Later', due: '2026-02-01', priority: 'low', done: false });
        seed('todos', { title: 'Sooner', due: '2026-01-20', priority: 'low', done: false });
        seed('todos', { title: 'No date either', priority: 'low', done: false });
        appPage.visit('/tasks');

        tasksPage.checkTasks({ order: ['Sooner', 'Later', 'No date', 'No date either'] });
    });

    /**
     * Test Description: The address stays with the front.
     */
    it('Shows every task on the back of the notebook too', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: 'Some day', priority: 'low', done: false });
        cy.viewport(768, 1024);
        appPage.visit('/schedule');
        appPage.turnBook({ flip: 'right' });
        appPage.goTo('today', 'pad');
        appPage.checkBook({ padBack: 'Today' });

        todayPage.configureToday({ seeAllTasks: true });
        tasksPage.checkTasks({ order: ['Some day'] });
        cy.location('hash').should('eq', '#/schedule');
    });
});
