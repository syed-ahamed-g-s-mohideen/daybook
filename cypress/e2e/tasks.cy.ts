import tasksPage from '@support/pages/tasksPage/tasksPage';
import { seed } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { failRequest, holdRequest, returnToWindow, verifyOneRequestHeld } from '@support/utils/network';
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
        tasksPage.verifyDetails(FIRST_TASK, '2026-01-20High');
        tasksPage.verifyDetails(SECOND_TASK, 'Normal');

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
     * Test Description: Presses "Add task" twice while the save is slow and verifies that one task is added.
     */
    it('Adds one task when the button is pressed twice', TEST_TAG_REGRESSION, () => {
        const release = holdRequest('POST', '/api/todos');

        tasksPage.open();
        tasksPage.fillForm({ title: FIRST_TASK });
        tasksPage.submitTwice();
        release();

        tasksPage.verifyTitleKept('');
        tasksPage.verifyTasks([FIRST_TASK]);
        verifyOneRequestHeld();
    });

    /**
     * Test Description: Types the next task while the last one is saving and verifies that it is not cleared.
     */
    it('Keeps what was typed while a task was saving', TEST_TAG_REGRESSION, () => {
        const release = holdRequest('POST', '/api/todos');

        tasksPage.open();
        tasksPage.fillForm({ title: FIRST_TASK });
        tasksPage.submit();
        tasksPage.typeTitle(SECOND_TASK);
        release();

        tasksPage.verifyTasks([FIRST_TASK]);
        tasksPage.verifyTitleKept(SECOND_TASK);
    });

    /**
     * Test Description: Presses delete twice and verifies that it is sent once and no failure is shown.
     */
    it('Deletes once when delete is pressed twice', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: FIRST_TASK, priority: 'normal', done: false });
        const release = holdRequest('DELETE', '/api/todos/*');

        tasksPage.open();
        tasksPage.deleteTwice(FIRST_TASK);
        release();

        tasksPage.verifyNoTasks();
        tasksPage.verifyNoError();
        verifyOneRequestHeld();
    });

    /**
     * Test Description: Edits a task, cancels once, updates its title and priority, and clears its due date.
     */
    it('Edits a task and clears its due date', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: FIRST_TASK, due: TODAY, priority: 'normal', done: false });

        tasksPage.open();
        tasksPage.edit(FIRST_TASK);
        tasksPage.cancel();
        tasksPage.verifyDetails(FIRST_TASK, `${TODAY}Normal`);

        tasksPage.edit(FIRST_TASK);
        tasksPage.typeTitle(SECOND_TASK);
        tasksPage.choosePriority('high');
        tasksPage.clearDue();
        tasksPage.submit();
        tasksPage.verifyDetails(SECOND_TASK, 'High');
    });

    /**
     * Test Description: Changes the tasks in another window and verifies that coming back shows them.
     */
    it('Catches up with another window when returned to', TEST_TAG_REGRESSION, () => {
        tasksPage.open();
        tasksPage.verifyNoTasks();
        seed('todos', { title: FIRST_TASK, priority: 'normal', done: false });

        returnToWindow();

        tasksPage.verifyTasks([FIRST_TASK]);
    });

    /**
     * Test Description: Fails the load made on returning to the window and verifies that the tasks
     * already shown stay, with the reason above them.
     */
    it('Keeps what is shown when loading it again fails', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: FIRST_TASK, priority: 'normal', done: false });
        tasksPage.open();
        tasksPage.verifyTasks([FIRST_TASK]);
        failRequest('GET', '/api/todos', 'Could not load the tasks');

        returnToWindow();

        tasksPage.verifyError('Could not load the tasks');
        tasksPage.verifyTasks([FIRST_TASK]);
    });

    /**
     * Test Description: Deletes a task that another window already deleted and verifies that it goes.
     */
    it('Drops a task that was deleted elsewhere', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: FIRST_TASK, priority: 'normal', done: false }).then(({ id }) => {
            tasksPage.open();
            tasksPage.verifyTasks([FIRST_TASK]);
            cy.request('DELETE', `/api/todos/${id}`);
        });

        tasksPage.delete(FIRST_TASK);

        tasksPage.verifyError('No such item');
        tasksPage.verifyNoTasks();
    });

    /**
     * Test Description: Keeps a task on screen when deleting it fails.
     */
    it('Keeps a task when deleting it fails', TEST_TAG_REGRESSION, () => {
        seed('todos', { title: FIRST_TASK, priority: 'normal', done: false });
        failRequest('DELETE', '/api/todos/*', 'Could not delete the task');

        tasksPage.open();
        tasksPage.delete(FIRST_TASK);

        tasksPage.verifyError('Could not delete the task');
        tasksPage.verifyTasks([FIRST_TASK]);
    });

    const broken = [
        {
            what: 'the server cannot be reached',
            reply: { forceNetworkError: true },
            message: 'Cannot reach the server. Check your connection and try again.',
        },
        {
            what: 'something else answers for the server',
            reply: { statusCode: 502, body: '<html>Bad gateway</html>' },
            message: 'The server could not answer (502)',
        },
        {
            what: 'a failure gives no reason',
            reply: { statusCode: 500, body: {} },
            message: 'The server could not answer (500)',
        },
    ];

    broken.forEach(({ what, reply, message }) => {
        /**
         * Test Description: Fails a save without a reason from the API and verifies the message in plain words.
         */
        it(`Says so in plain words when ${what}`, TEST_TAG_REGRESSION, () => {
            cy.intercept({ method: 'POST', pathname: '/api/todos' }, reply);

            tasksPage.open();
            tasksPage.fillForm({ title: FIRST_TASK });
            tasksPage.submit();

            tasksPage.verifyError(message);
            tasksPage.verifyTitleKept(FIRST_TASK);
        });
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
