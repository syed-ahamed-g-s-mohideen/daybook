import tasksPage from '@support/pages/tasksPage/tasksPage';
import { seed } from '@support/utils/api';
import { failRequest } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('To-do', () => {
    const FIRST_TASK = 'Write the test plan';
    const SECOND_TASK = 'Review the results';

    /**
     * Test Description: Adds, completes, reloads, unticks and deletes tasks.
     */
    it('Adds, completes and deletes tasks', TEST_TAG_SMOKE, () => {
        tasksPage.open();
        tasksPage.verifyNoTasks();

        // --- Step 1: Add two tasks ---
        tasksPage.add({ title: FIRST_TASK, due: '2026-01-20', priority: 'high' });
        tasksPage.add({ title: SECOND_TASK });
        tasksPage.verifyTasks([FIRST_TASK, SECOND_TASK]);
        tasksPage.verifyDetails(FIRST_TASK, '2026-01-20high');
        tasksPage.verifyDetails(SECOND_TASK, 'normal');

        // --- Step 2: Complete the first task; it stays done after a reload ---
        tasksPage.toggle(FIRST_TASK);
        tasksPage.verifyDone(FIRST_TASK, true);
        cy.reload();
        tasksPage.verifyDone(FIRST_TASK, true);
        tasksPage.verifyDone(SECOND_TASK, false);

        // --- Step 3: Untick it and delete the other ---
        tasksPage.toggle(FIRST_TASK);
        tasksPage.verifyDone(FIRST_TASK, false);
        tasksPage.delete(SECOND_TASK);
        tasksPage.verifyTasks([FIRST_TASK]);
    });

    const filters = [
        { filter: 'All', titles: [FIRST_TASK, SECOND_TASK] },
        { filter: 'Open', titles: [FIRST_TASK] },
        { filter: 'Done', titles: [SECOND_TASK] },
    ];

    filters.forEach(({ filter, titles }) => {
        /**
         * Test Description: Verifies which tasks a filter lists.
         */
        it(`Lists the right tasks under ${filter}`, TEST_TAG_REGRESSION, () => {
            seed('todos', { title: FIRST_TASK, priority: 'normal', done: false });
            seed('todos', { title: SECOND_TASK, priority: 'low', done: true });

            tasksPage.open();
            tasksPage.filterBy('Done');
            tasksPage.filterBy(filter);
            tasksPage.verifyTasks(titles);
        });
    });

    /**
     * Test Description: Completes and adds tasks under a filter and verifies where they go.
     */
    it('Moves tasks between filtered lists', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: FIRST_TASK, priority: 'normal', done: false });

        tasksPage.open();
        tasksPage.filterBy('Open');
        tasksPage.toggle(FIRST_TASK);
        tasksPage.verifyNoTasks();

        tasksPage.filterBy('Done');
        tasksPage.verifyTasks([FIRST_TASK]);
        tasksPage.add({ title: SECOND_TASK });
        tasksPage.verifyTasks([FIRST_TASK]);
        tasksPage.filterBy('Open');
        tasksPage.verifyTasks([SECOND_TASK]);
    });

    /**
     * Test Description: Fails one save, verifies the message and the kept text, then saves and verifies it clears.
     */
    it('Keeps what was typed when a task cannot be saved', TEST_TAG_REGRESSION, () => {
        cy.intercept(
            { method: 'POST', pathname: '/api/todos', times: 1 },
            { statusCode: 500, body: { error: 'Could not save the task' } },
        );

        tasksPage.open();
        tasksPage.fillForm({ title: FIRST_TASK });
        tasksPage.submit();
        tasksPage.verifyError('Could not save the task');
        tasksPage.verifyTitleKept(FIRST_TASK);
        tasksPage.verifyNoTasks();

        tasksPage.submit();
        tasksPage.verifyTasks([FIRST_TASK]);
        tasksPage.verifyNoError();
    });

    /**
     * Test Description: Fails the load of the list and verifies the message.
     */
    it('Says why the tasks cannot be loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/todos', 'Could not load the tasks');

        tasksPage.open();
        tasksPage.verifyError('Could not load the tasks');
    });
});
