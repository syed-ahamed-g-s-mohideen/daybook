import accountsPage from '@support/pages/accountsPage/accountsPage';
import appPage from '@support/pages/appPage/appPage';
import checklistsPage from '@support/pages/checklistsPage/checklistsPage';
import modalPage from '@support/pages/modalPage/modalPage';
import notesPage from '@support/pages/notesPage/notesPage';
import tasksPage from '@support/pages/tasksPage/tasksPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';
import { seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Keyboard', () => {
    /**
     * Test Description: Adds a task without a mouse: opens the dialog, types, picks from a list, saves, and is back on the button.
     */
    it('Adds a task with the keyboard alone', TEST_TAG_SMOKE, () => {
        appPage.visit('/tasks');
        appPage.useKeyboard({ focus: 'open-task-modal', keys: ['SPACE'] });
        appPage.checkFocus({ control: 'task-title' });
        appPage.useKeyboard({ type: 'Water the plants' });

        appPage.useKeyboard({ focus: 'select-priority', keys: ['DOWN'] });
        modalPage.checkPicker('priority', { isOpen: true });
        appPage.useKeyboard({ keys: ['HOME', 'SPACE'] });
        modalPage.checkPicker('priority', { isOpen: false, choice: 'High' });
        appPage.checkFocus({ control: 'select-priority' });

        appPage.useKeyboard({ focus: 'modal-submit', keys: ['SPACE'] });
        modalPage.checkDialog({ isOpen: false });
        tasksPage.checkTasks({ order: ['Water the plants'] });
        tasksPage.checkTask('Water the plants', { priority: 'High', done: false });
        appPage.checkFocus({ control: 'open-task-modal' });
    });

    /**
     * Test Description: Escape closes the open list first, then the form. A form with changes asks before it closes.
     */
    it('Closes one thing at a time with Escape', TEST_TAG_REGRESSION, () => {
        appPage.visit('/tasks');
        appPage.useKeyboard({ focus: 'open-task-modal', keys: ['SPACE'] });

        appPage.useKeyboard({ focus: 'select-priority', keys: ['DOWN'] });
        modalPage.checkPicker('priority', { isOpen: true });
        appPage.useKeyboard({ keys: ['ESC'] });
        modalPage.checkPicker('priority', { isOpen: false });
        appPage.checkFocus({ control: 'select-priority' });
        appPage.useKeyboard({ keys: ['ESC'] });
        modalPage.checkDialog({ isOpen: false });
        appPage.checkFocus({ control: 'open-task-modal' });

        appPage.useKeyboard({ keys: ['SPACE'], type: 'Half a thought' }, { keys: ['ESC'] });
        appPage.checkFocus({ control: 'confirm-no' });
        appPage.useKeyboard({ keys: ['ESC'] });
        modalPage.checkDialog({ heading: 'New Task' });
        modalPage.checkTaskForm({ title: 'Half a thought' });
        modalPage.dismiss({ by: 'device', discard: true });
        modalPage.checkDialog({ isOpen: false });
    });

    /**
     * Test Description: Moves through a filter of the ledger with the arrow keys, and leaves it with Escape.
     */
    it('Filters the ledger with the arrow keys', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank').then(({ id: accountId }) => {
            const entry = { date: TODAY, amount: 100, category: 'other', accountId };
            seed('transactions', { ...entry, kind: 'expense', note: 'Bread' });
            seed('transactions', { ...entry, kind: 'income', note: 'Refund' });
        });

        appPage.visit('/money');
        appPage.useKeyboard({ focus: 'money-filter-type', keys: ['DOWN', 'END', 'UP'] });
        appPage.checkFocus({ control: 'money-opt-type-income' });
        appPage.useKeyboard({ keys: ['ESC'] });
        appPage.checkFocus({ control: 'money-filter-type' });
        transactionsPage.checkLedger({ count: 2 });

        appPage.useKeyboard({ keys: ['DOWN', 'DOWN', 'SPACE'] });
        transactionsPage.checkLedger({ count: 1, text: 'Bread' });
    });

    /**
     * Test Description: After a delete the focus goes to the next row, then to the last one, and to the title when none is left.
     */
    it('Moves the focus to the next row after a delete', TEST_TAG_REGRESSION, () => {
        ['One', 'Two', 'Three'].forEach((name) => seedAccount(name));

        appPage.visit('/money/accounts');
        accountsPage.pressByKeyboard('Delete', 'One');
        accountsPage.checkAccountList({ focused: { action: 'Delete', name: 'Two' } });
        accountsPage.pressByKeyboard('Delete', 'Three');
        accountsPage.checkAccountList({ focused: { action: 'Delete', name: 'Two' } });
        appPage.useKeyboard({ keys: ['SPACE'] });
        appPage.checkFocus({ text: 'Your accounts' });
    });

    /**
     * Test Description: The same holds for the items of a checklist, which is locked while it saves.
     */
    it('Moves the focus to the next item of a checklist after a delete', TEST_TAG_REGRESSION, () => {
        const items = ['Charger', 'Passport'].map((text) => ({ id: text, text, done: false }));
        seed('checklists', { name: 'Packing', items });

        appPage.visit('/checklists');
        checklistsPage.deleteByKeyboard('Charger');

        checklistsPage.checkList('Packing', { focusedDelete: 'Passport' });
        checklistsPage.checkList('Packing', { items: [{ text: 'Passport', done: false }] });
    });

    /**
     * Test Description: Puts the second note first and back again with its buttons, which keep the focus. The order is kept.
     */
    it('Moves a note with its buttons', TEST_TAG_REGRESSION, () => {
        seed('notes', { title: 'First', body: '', pinned: false });
        seed('notes', { title: 'Second', body: '', pinned: false }).then(({ id }) => {
            appPage.visit('/notes');
            notesPage.checkZone('all', { titles: ['First', 'Second'] });
            appPage.useKeyboard({ focus: `up-note-${id}`, keys: ['SPACE'] });
            notesPage.checkZone('all', { titles: ['Second', 'First'] });
            appPage.checkFocus({ control: `up-note-${id}` });

            // it is the first one already
            appPage.useKeyboard({ keys: ['SPACE'] });
            notesPage.checkZone('all', { titles: ['Second', 'First'] });

            notesPage.configureNotes({ pin: ['Second'] });
            notesPage.checkZone('pinned', { titles: ['Second'] });
            // it is the only pinned one
            appPage.useKeyboard({ focus: `down-note-${id}`, keys: ['SPACE'] });
            notesPage.checkZone('pinned', { titles: ['Second'] });
            notesPage.configureNotes({ unpin: ['Second'] });
            notesPage.checkZone('all', { titles: ['Second', 'First'] });

            cy.reload();
            notesPage.checkZone('all', { titles: ['Second', 'First'] });

            appPage.useKeyboard({ focus: `down-note-${id}`, keys: ['SPACE'] });
            notesPage.checkZone('all', { titles: ['First', 'Second'] });
        });
    });

    /**
     * Test Description: Fills an empty journal from the keyboard. The button is gone afterwards, so the title takes the focus.
     */
    it('Keeps the focus on the page when a button goes away', TEST_TAG_REGRESSION, () => {
        appPage.visit('/');
        appPage.useKeyboard({ focus: 'load-sample', keys: ['SPACE'] });

        appPage.checkFocus({ text: 'Today · Overview & Bills' });
    });
});
