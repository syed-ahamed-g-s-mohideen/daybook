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
        tasksPage.open();
        appPage.focusOn('open-task-modal');
        appPage.pressButton();
        appPage.verifyFocusOn('task-title');
        appPage.typeText('Water the plants');

        appPage.focusOn('select-priority');
        appPage.pressKey('DOWN');
        modalPage.verifyMenu('priority', true);
        appPage.pressKey('HOME');
        appPage.pressButton();
        modalPage.verifyMenu('priority', false);
        modalPage.verifyChoice('priority', 'High');
        appPage.verifyFocusOn('select-priority');

        appPage.focusOn('modal-submit');
        appPage.pressButton();
        modalPage.verifyClosed();
        tasksPage.verifyTasks({ count: 1, text: ['Water the plants', 'High'] });
        appPage.verifyFocusOn('open-task-modal');
    });

    /**
     * Test Description: Escape closes the open list first, then the form. A form with changes asks before it closes.
     */
    it('Closes one thing at a time with Escape', TEST_TAG_REGRESSION, () => {
        tasksPage.open();
        appPage.focusOn('open-task-modal');
        appPage.pressButton();

        appPage.focusOn('select-priority');
        appPage.pressKey('DOWN');
        modalPage.verifyMenu('priority', true);
        appPage.pressKey('ESC');
        modalPage.verifyMenu('priority', false);
        appPage.verifyFocusOn('select-priority');
        appPage.pressKey('ESC');
        modalPage.verifyClosed();
        appPage.verifyFocusOn('open-task-modal');

        appPage.pressButton();
        appPage.typeText('Half a thought');
        appPage.pressKey('ESC');
        appPage.verifyFocusOn('confirm-no');
        appPage.pressKey('ESC');
        modalPage.verifyOpen('New Task');
        modalPage.cancelByDevice();
        appPage.answerQuestion('yes');
        modalPage.verifyClosed();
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

        transactionsPage.open();
        appPage.focusOn('money-filter-type');
        appPage.pressKey('DOWN');
        appPage.pressKey('END');
        appPage.pressKey('UP');
        appPage.verifyFocusOn('money-opt-type-income');
        appPage.pressKey('ESC');
        appPage.verifyFocusOn('money-filter-type');
        transactionsPage.verifyLedger({ count: 2 });

        appPage.pressKey('DOWN');
        appPage.pressKey('DOWN');
        appPage.pressButton();
        transactionsPage.verifyLedger({ count: 1, text: 'Bread' });
    });

    /**
     * Test Description: After a delete the focus goes to the next row, then to the last one, and to the title when none is left.
     */
    it('Moves the focus to the next row after a delete', TEST_TAG_REGRESSION, () => {
        ['One', 'Two', 'Three'].forEach((name) => seedAccount(name));

        accountsPage.openList();
        accountsPage.pressByKeyboard('Delete', 'One');
        accountsPage.verifyHasFocus('Delete', 'Two');
        accountsPage.pressByKeyboard('Delete', 'Three');
        accountsPage.verifyHasFocus('Delete', 'Two');
        appPage.pressButton();
        appPage.verifyFocusedText('Your accounts');
    });

    /**
     * Test Description: The same holds for the items of a checklist, which is locked while it saves.
     */
    it('Moves the focus to the next item of a checklist after a delete', TEST_TAG_REGRESSION, () => {
        const items = ['Charger', 'Passport'].map((text) => ({ id: text, text, done: false }));
        seed('checklists', { name: 'Packing', items });

        checklistsPage.open();
        checklistsPage.deleteByKeyboard('Charger');

        checklistsPage.verifyDeleteHasFocus('Passport');
    });

    /**
     * Test Description: Puts the second note first and back again with its buttons, which keep the focus. The order is kept.
     */
    it('Moves a note with its buttons', TEST_TAG_REGRESSION, () => {
        seed('notes', { title: 'First', body: '', pinned: false });
        seed('notes', { title: 'Second', body: '', pinned: false }).then(({ id }) => {
            notesPage.open();
            notesPage.verifyZone('all', { titles: ['First', 'Second'] });
            appPage.focusOn(`up-note-${id}`);
            appPage.pressButton();
            notesPage.verifyZone('all', { titles: ['Second', 'First'] });
            appPage.verifyFocusOn(`up-note-${id}`);

            appPage.pressButton(); // it is the first one already
            notesPage.verifyZone('all', { titles: ['Second', 'First'] });

            notesPage.togglePin(id);
            notesPage.verifyZone('pinned', { titles: ['Second'] });
            appPage.focusOn(`down-note-${id}`);
            appPage.pressButton(); // it is the only pinned one
            notesPage.verifyZone('pinned', { titles: ['Second'] });
            notesPage.togglePin(id);
            notesPage.verifyZone('all', { titles: ['Second', 'First'] });

            cy.reload();
            notesPage.verifyZone('all', { titles: ['Second', 'First'] });

            appPage.focusOn(`down-note-${id}`);
            appPage.pressButton();
            notesPage.verifyZone('all', { titles: ['First', 'Second'] });
        });
    });

    /**
     * Test Description: Fills an empty journal from the keyboard. The button is gone afterwards, so the title takes the focus.
     */
    it('Keeps the focus on the page when a button goes away', TEST_TAG_REGRESSION, () => {
        appPage.visit('/');
        appPage.focusOn('load-sample');
        appPage.pressButton();

        appPage.verifyFocusedText('Today · Overview & Bills');
    });
});
