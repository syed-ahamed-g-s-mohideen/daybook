import appPage from '@support/pages/appPage/appPage';
import checklistsPage from '@support/pages/checklistsPage/checklistsPage';
import { seed } from '@support/utils/api';
import { failRequest, holdRequest } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Checklists', () => {
    const LIST = 'Packing';
    const FIRST_ITEM = 'Charger';
    const SECOND_ITEM = 'Passport';

    /**
     * Gives both items of the list with their ticks.
     * @param first - Whether the first item is ticked.
     * @param second - Whether the second item is ticked.
     * @returns The two rows as they should be shown.
     */
    const bothItems = (first: boolean, second: boolean) => [
        { text: FIRST_ITEM, done: first },
        { text: SECOND_ITEM, done: second },
    ];

    /**
     * Saves the list with both items before the page is opened.
     * @param done - Whether both are ticked already.
     * @returns The saved list, with its id.
     */
    const seedBoth = (done: boolean) =>
        seed('checklists', {
            name: LIST,
            items: [
                { id: 'a', text: FIRST_ITEM, done },
                { id: 'b', text: SECOND_ITEM, done },
            ],
        });

    /**
     * Test Description: Builds a list, ticks and unticks an item, then deletes an item and the list.
     */
    it('Builds a list and takes it apart', TEST_TAG_SMOKE, () => {
        appPage.visit('/checklists');
        checklistsPage.checkLists({ names: [] });

        // --- Step 1: Add a list with two items ---
        checklistsPage.addList(LIST);
        checklistsPage.checkList(LIST, { items: [] });
        checklistsPage.configureList(LIST, { add: [FIRST_ITEM, SECOND_ITEM] });
        checklistsPage.checkList(LIST, { items: bothItems(false, false) });

        // --- Step 2: Tick and untick one item ---
        checklistsPage.configureList(LIST, { tick: [FIRST_ITEM] });
        checklistsPage.checkList(LIST, { items: bothItems(true, false) });
        checklistsPage.configureList(LIST, { untick: [FIRST_ITEM] });
        checklistsPage.checkList(LIST, { items: bothItems(false, false) });

        // --- Step 3: Delete an item, then the list ---
        checklistsPage.configureList(LIST, { remove: [FIRST_ITEM] });
        checklistsPage.checkList(LIST, { items: [{ text: SECOND_ITEM, done: false }], missing: [FIRST_ITEM] });
        checklistsPage.configureList(LIST, { isDeleted: true });
        checklistsPage.checkLists({ names: [] });
    });

    /**
     * Test Description: Adds two lists with their items and verifies that each keeps its own, also after a reload.
     */
    it('Keeps the items and ticks of two lists apart', TEST_TAG_REGRESSION, () => {
        appPage.visit('/checklists');
        checklistsPage.addList(LIST, [FIRST_ITEM]);
        checklistsPage.addList('Shopping', ['Rice', 'Milk']);
        checklistsPage.configureList('Shopping', { tick: ['Milk'] });

        cy.reload();

        checklistsPage.checkLists({ names: [LIST, 'Shopping'] });
        checklistsPage.checkList(LIST, { items: [{ text: FIRST_ITEM, done: false }], missing: ['Rice'] });
        checklistsPage.checkList('Shopping', {
            items: [
                { text: 'Rice', done: false },
                { text: 'Milk', done: true },
            ],
        });
    });

    /**
     * Test Description: Resets one finished list and verifies that another list and its ticks are untouched.
     */
    it('Resets one list to use it again', TEST_TAG_REGRESSION, () => {
        const untouched = { items: [{ text: 'Rice', done: true }] };
        seedBoth(true);
        seed('checklists', { name: 'Shopping', items: [{ id: 'c', text: 'Rice', done: true }] });

        appPage.visit('/checklists');
        checklistsPage.checkList(LIST, { items: bothItems(true, true) });
        checklistsPage.configureList(LIST, { untickAll: true });
        checklistsPage.checkList(LIST, { items: bothItems(false, false) });

        cy.reload();
        checklistsPage.checkList(LIST, { items: bothItems(false, false) });
        checklistsPage.checkList('Shopping', untouched);
    });

    /**
     * Test Description: Holds a save and verifies that the list cannot be changed until it is done, so a
     * second tick is not lost.
     */
    it('Waits for a save before taking the next change', TEST_TAG_REGRESSION, () => {
        seedBoth(false);
        const release = holdRequest('PATCH', '/api/checklists/**');

        appPage.visit('/checklists');
        checklistsPage.checkList(LIST, { isLocked: false });
        checklistsPage.configureList(LIST, { tick: [FIRST_ITEM], isSaved: false });
        checklistsPage.checkList(LIST, { isLocked: true });

        release();
        checklistsPage.checkList(LIST, { isLocked: false });
        checklistsPage.configureList(LIST, { tick: [SECOND_ITEM] });
        checklistsPage.checkList(LIST, { items: bothItems(true, true) });
        cy.reload();
        checklistsPage.checkList(LIST, { items: bothItems(true, true) });
    });

    /**
     * Test Description: Moves to another field while a tick is saving and verifies that the focus stays there.
     */
    it('Leaves the focus where it moved during a save', TEST_TAG_REGRESSION, () => {
        seed('checklists', { name: LIST, items: [{ id: 'a', text: FIRST_ITEM, done: false }] });
        const release = holdRequest('PATCH', '/api/checklists/**');

        appPage.visit('/checklists');
        checklistsPage.configureList(LIST, { tick: [FIRST_ITEM], isSaved: false });
        checklistsPage.checkList(LIST, { isLocked: true });
        checklistsPage.configureList(LIST, { focusName: true });
        release();

        checklistsPage.checkList(LIST, { isLocked: false, items: [{ text: FIRST_ITEM, done: true }] });
        checklistsPage.checkLists({ isNameFocused: true });
    });

    /**
     * Test Description: Fails the save of a new item and verifies the message and that the text is kept.
     */
    it('Keeps what was typed when an item cannot be saved', TEST_TAG_REGRESSION, () => {
        seed('checklists', { name: LIST, items: [] });
        failRequest('POST', '/api/checklists/*/items', 'Could not save the list');

        appPage.visit('/checklists');
        checklistsPage.configureList(LIST, { add: [FIRST_ITEM], isSaved: false });
        checklistsPage.checkLists({ error: 'Could not save the list' });
        checklistsPage.checkList(LIST, { typedItem: FIRST_ITEM, items: [] });
    });

    /**
     * Test Description: Adds an item in another window, then ticks here and verifies that both are kept.
     */
    it('Keeps items added in another window', TEST_TAG_REGRESSION, () => {
        const first = { id: 'a', text: FIRST_ITEM, done: false };

        seed('checklists', { name: LIST, items: [first] }).then(({ id }) => {
            appPage.visit('/checklists');
            checklistsPage.checkList(LIST, { items: [{ text: FIRST_ITEM, done: false }] });
            cy.request('PATCH', `/api/checklists/${id}`, {
                items: [first, { id: 'b', text: SECOND_ITEM, done: true }],
            });
        });

        checklistsPage.configureList(LIST, { tick: [FIRST_ITEM], isSaved: false });

        checklistsPage.checkList(LIST, { items: bothItems(true, true) });
    });

    /**
     * Test Description: Ticks an item of a list that another window deleted.
     */
    it('Drops a list that was deleted elsewhere', TEST_TAG_REGRESSION, () => {
        seed('checklists', { name: LIST, items: [{ id: 'a', text: FIRST_ITEM, done: false }] }).then(({ id }) => {
            appPage.visit('/checklists');
            checklistsPage.checkList(LIST, { items: [{ text: FIRST_ITEM, done: false }] });
            cy.request('DELETE', `/api/checklists/${id}`);
        });

        checklistsPage.configureList(LIST, { tick: [FIRST_ITEM], isSaved: false });

        checklistsPage.checkLists({ error: 'No such item', names: [] });
    });

    /**
     * Test Description: Renames a checklist, cancels once, then saves the new name.
     */
    it('Renames a checklist and cancels without saving', TEST_TAG_REGRESSION, () => {
        const items = [{ text: FIRST_ITEM, done: false }];
        seed('checklists', { name: LIST, items: [{ id: 'a', text: FIRST_ITEM, done: false }] });

        appPage.visit('/checklists');
        checklistsPage.configureList(LIST, { rename: 'Wrong', isCancelled: true });
        checklistsPage.checkLists({ names: [LIST], typedName: '' });
        checklistsPage.checkList(LIST, { items });

        checklistsPage.configureList(LIST, { rename: 'Travel' });
        checklistsPage.checkLists({ names: ['Travel'], typedName: '' });
        cy.reload();
        checklistsPage.checkLists({ names: ['Travel'] });
        checklistsPage.checkList('Travel', { items });
    });

    /**
     * Test Description: Fails the load of the page and verifies the message.
     */
    it('Says why the checklists cannot be loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/checklists', 'Could not load the lists');

        appPage.visit('/checklists');
        checklistsPage.checkLists({ error: 'Could not load the lists' });
    });
});
