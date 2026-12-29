import checklistsPage from '@support/pages/checklistsPage/checklistsPage';
import { seed } from '@support/utils/api';
import { failRequest, holdRequest } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Checklists', () => {
    const LIST = 'Packing';
    const FIRST_ITEM = 'Charger';
    const SECOND_ITEM = 'Passport';

    /**
     * Test Description: Builds a list, ticks and unticks an item, then deletes an item and the list.
     */
    it('Builds a list and takes it apart', TEST_TAG_SMOKE, () => {
        checklistsPage.open();
        checklistsPage.verifyNoLists();

        // --- Step 1: Add a list with two items ---
        checklistsPage.addList(LIST);
        checklistsPage.verifyProgress(LIST, 0, 0);
        checklistsPage.addItem(LIST, FIRST_ITEM);
        checklistsPage.addItem(LIST, SECOND_ITEM);
        checklistsPage.verifyProgress(LIST, 0, 2);

        // --- Step 2: Tick and untick one item ---
        checklistsPage.toggleItem(LIST, FIRST_ITEM);
        checklistsPage.verifyProgress(LIST, 1, 2);
        checklistsPage.verifyItem(LIST, FIRST_ITEM, true);
        checklistsPage.verifyItem(LIST, SECOND_ITEM, false);
        checklistsPage.toggleItem(LIST, FIRST_ITEM);
        checklistsPage.verifyProgress(LIST, 0, 2);

        // --- Step 3: Delete an item, then the list ---
        checklistsPage.delete(FIRST_ITEM);
        checklistsPage.verifyNoItem(LIST, FIRST_ITEM);
        checklistsPage.verifyProgress(LIST, 0, 1);
        checklistsPage.delete(LIST);
        checklistsPage.verifyNoLists();
    });

    /**
     * Test Description: Resets one finished list and verifies that another list and its ticks are untouched.
     */
    it('Resets one list to use it again', TEST_TAG_REGRESSION, () => {
        seed('checklists', {
            name: LIST,
            items: [
                { id: 'a', text: FIRST_ITEM, done: true },
                { id: 'b', text: SECOND_ITEM, done: true },
            ],
        });
        seed('checklists', { name: 'Shopping', items: [{ id: 'c', text: 'Rice', done: true }] });

        checklistsPage.open();
        checklistsPage.verifyProgress(LIST, 2, 2);
        checklistsPage.untickAll(LIST);
        checklistsPage.verifyProgress(LIST, 0, 2);

        cy.reload();
        checklistsPage.verifyProgress(LIST, 0, 2);
        checklistsPage.verifyItem(LIST, SECOND_ITEM, false);
        checklistsPage.verifyProgress('Shopping', 1, 1);
    });

    /**
     * Test Description: Holds a save and verifies that the list cannot be changed until it is done, so a
     * second tick is not lost.
     */
    it('Waits for a save before taking the next change', TEST_TAG_REGRESSION, () => {
        seed('checklists', {
            name: LIST,
            items: [
                { id: 'a', text: FIRST_ITEM, done: false },
                { id: 'b', text: SECOND_ITEM, done: false },
            ],
        });
        const release = holdRequest('PATCH', '/api/checklists/**');

        checklistsPage.open();
        checklistsPage.verifyLocked(LIST, false);
        checklistsPage.toggleItem(LIST, FIRST_ITEM);
        checklistsPage.verifyLocked(LIST, true);

        release();
        checklistsPage.verifyLocked(LIST, false);
        checklistsPage.toggleItem(LIST, SECOND_ITEM);
        checklistsPage.verifyProgress(LIST, 2, 2);
        cy.reload();
        checklistsPage.verifyProgress(LIST, 2, 2);
    });

    /**
     * Test Description: Moves to another field while a tick is saving and verifies that the focus stays there.
     */
    it('Leaves the focus where it moved during a save', TEST_TAG_REGRESSION, () => {
        seed('checklists', { name: LIST, items: [{ id: 'a', text: FIRST_ITEM, done: false }] });
        const release = holdRequest('PATCH', '/api/checklists/**');

        checklistsPage.open();
        checklistsPage.toggleItem(LIST, FIRST_ITEM);
        checklistsPage.verifyLocked(LIST, true);
        checklistsPage.focusNewListName();
        release();

        checklistsPage.verifyLocked(LIST, false);
        checklistsPage.verifyNewListNameFocused();
    });

    /**
     * Test Description: Fails the save of a new item and verifies the message and that the text is kept.
     */
    it('Keeps what was typed when an item cannot be saved', TEST_TAG_REGRESSION, () => {
        seed('checklists', { name: LIST, items: [] });
        failRequest('POST', '/api/checklists/*/items', 'Could not save the list');

        checklistsPage.open();
        checklistsPage.submitItem(LIST, FIRST_ITEM);
        checklistsPage.verifyError('Could not save the list');
        checklistsPage.verifyItemKept(LIST, FIRST_ITEM);
        checklistsPage.verifyProgress(LIST, 0, 0);
    });

    /**
     * Test Description: Adds an item in another window, then ticks here and verifies that both are kept.
     */
    it('Keeps items added in another window', TEST_TAG_REGRESSION, () => {
        const first = { id: 'a', text: FIRST_ITEM, done: false };

        seed('checklists', { name: LIST, items: [first] }).then(({ id }) => {
            checklistsPage.open();
            checklistsPage.verifyProgress(LIST, 0, 1);
            cy.request('PATCH', `/api/checklists/${id}`, {
                items: [first, { id: 'b', text: SECOND_ITEM, done: true }],
            });
        });

        checklistsPage.toggleItem(LIST, FIRST_ITEM);

        checklistsPage.verifyProgress(LIST, 2, 2);
        checklistsPage.verifyItem(LIST, SECOND_ITEM, true);
    });

    /**
     * Test Description: Ticks an item of a list that another window deleted.
     */
    it('Drops a list that was deleted elsewhere', TEST_TAG_REGRESSION, () => {
        seed('checklists', { name: LIST, items: [{ id: 'a', text: FIRST_ITEM, done: false }] }).then(({ id }) => {
            checklistsPage.open();
            checklistsPage.verifyProgress(LIST, 0, 1);
            cy.request('DELETE', `/api/checklists/${id}`);
        });

        checklistsPage.toggleItem(LIST, FIRST_ITEM);

        checklistsPage.verifyError('No such item');
        checklistsPage.verifyNoLists();
    });

    /**
     * Test Description: Renames a checklist, cancels once, then saves the new name.
     */
    it('Renames a checklist and cancels without saving', TEST_TAG_REGRESSION, () => {
        seed('checklists', { name: LIST, items: [{ id: 'a', text: FIRST_ITEM, done: false }] });

        checklistsPage.open();
        checklistsPage.edit(LIST);
        checklistsPage.cancel();
        checklistsPage.verifyProgress(LIST, 0, 1);

        checklistsPage.edit(LIST);
        checklistsPage.setName('Travel');
        checklistsPage.saveList();
        checklistsPage.verifyProgress('Travel', 0, 1);
    });

    /**
     * Test Description: Fails the load of the page and verifies the message.
     */
    it('Says why the checklists cannot be loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/checklists', 'Could not load the lists');

        checklistsPage.open();
        checklistsPage.verifyError('Could not load the lists');
    });
});
