import appPage from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import notesPage from '@support/pages/notesPage/notesPage';
import { seed } from '@support/utils/api';
import { returnToWindow } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Chapter 04: Notes', () => {
    it('Creates, edits, pins, unpins, and deletes sticky notes', TEST_TAG_SMOKE, () => {
        const body = 'Borrow two.\nReturn in May.';

        appPage.visit('/notes');
        notesPage.checkZone('pinned', { text: 'Click the pin icon on any sticker to keep it here.' });

        notesPage.addNote({ title: 'Book list', body, color: 2 });
        notesPage.checkZone('all', { titles: ['Book list'] });
        notesPage.checkNote('Book list', { body, isPinned: false });

        notesPage.openNote('Book list');
        modalPage.checkNoteForm({ body, color: 2 });
        modalPage.configureNote({ title: 'Reading list', body: 'Updated body', color: 1 });
        modalPage.submit();
        notesPage.checkZone('all', { titles: ['Reading list'] });
        notesPage.checkNote('Reading list', { body: 'Updated body' });

        cy.reload();
        notesPage.openNote('Reading list');
        modalPage.checkNoteForm({ body: 'Updated body', color: 1 });
        modalPage.dismiss();

        notesPage.configureNotes({ pin: ['Reading list'] });
        notesPage.checkZone('pinned', { titles: ['Reading list'] });
        notesPage.checkZone('all', { text: 'All your notes are pinned' });
        notesPage.checkNote('Reading list', { isPinned: true });

        notesPage.configureNotes({ unpin: ['Reading list'] });
        notesPage.checkZone('all', { titles: ['Reading list'] });
        notesPage.checkNote('Reading list', { isPinned: false });

        notesPage.configureNotes({ remove: ['Reading list'] });
        notesPage.checkZone('all', { titles: [] });
    });

    /**
     * Test Description: Searches title and body, ignoring case.
     */
    it('Searches across pinned and unpinned notes and handles no matches', TEST_TAG_REGRESSION, () => {
        seed('notes', { title: 'Pinned Idea', body: 'Solar charger', pinned: true });
        seed('notes', { title: 'Weekend Plan', body: 'Cycle to the lake.', pinned: false });

        appPage.visit('/notes');
        notesPage.checkZone('pinned', { titles: ['Pinned Idea'] });
        notesPage.checkZone('all', { titles: ['Weekend Plan'] });

        notesPage.configureNotes({ search: 'LAKE' });
        notesPage.checkZone('pinned', { titles: [] });
        notesPage.checkZone('all', { titles: ['Weekend Plan'] });

        notesPage.configureNotes({ search: 'mountain' });
        notesPage.checkZone('all', { text: 'No matching notes found.' });

        notesPage.configureNotes({ search: '' });
        notesPage.checkZone('pinned', { titles: ['Pinned Idea'] });
        notesPage.checkZone('all', { titles: ['Weekend Plan'] });
    });

    /**
     * Test Description: Dragging reorders, pins and unpins.
     */
    it('Reorders and pins/unpins notes via drag and drop', TEST_TAG_REGRESSION, () => {
        seed('notes', { title: 'Alpha', body: 'First', pinned: false });
        seed('notes', { title: 'Beta', body: 'Second', pinned: false });
        seed('notes', { title: 'Gamma', body: 'Third', pinned: false });

        appPage.visit('/notes');
        notesPage.checkZone('all', { titles: ['Alpha', 'Beta', 'Gamma'] });
        notesPage.dropWithoutDrag('pinned');
        notesPage.dropWithoutDrag('all');
        notesPage.dropWithoutDrag('Alpha');
        notesPage.checkZone('all', { titles: ['Alpha', 'Beta', 'Gamma'] });

        notesPage.configureNotes({ drag: { from: 'Gamma', to: 'Alpha' } });
        notesPage.checkZone('all', { titles: ['Gamma', 'Alpha', 'Beta'] });

        notesPage.configureNotes({ drag: { from: 'Beta', to: 'pinned' } });
        notesPage.checkZone('pinned', { titles: ['Beta'] });
        notesPage.checkZone('all', { titles: ['Gamma', 'Alpha'] });

        notesPage.openNote('Beta');
        modalPage.submit();

        notesPage.configureNotes({ drag: { from: 'Gamma', to: 'Beta' } });
        notesPage.checkZone('pinned', { titles: ['Gamma', 'Beta'] });

        notesPage.configureNotes({ drag: { from: 'Beta', to: 'all' } });
        notesPage.checkZone('pinned', { titles: ['Gamma'] });
        notesPage.checkZone('all', { titles: ['Alpha', 'Beta'] });
        notesPage.checkNote('Beta', { body: 'Second', isPinned: false });
    });

    /**
     * Test Description: Dropping a note deleted elsewhere changes nothing.
     */
    it('Ignores the drop of a note that another window has deleted', TEST_TAG_REGRESSION, () => {
        seed('notes', { title: 'Stays', body: 'First', pinned: false });
        seed('notes', { title: 'Goes', body: 'Second', pinned: false }).then(({ id }) => {
            appPage.visit('/notes');
            notesPage.configureNotes({ pickUp: 'Goes' });
            cy.request('DELETE', `/api/notes/${id}`);
            returnToWindow();
            notesPage.checkZone('all', { titles: ['Stays'] });

            notesPage.dropWithoutDrag('pinned');
        });

        notesPage.checkZone('pinned', { titles: [] });
        notesPage.checkZone('all', { titles: ['Stays'] });
        appPage.checkPage({ error: false });
    });

    /**
     * Test Description: Both note lists paginate on each viewport.
     */
    it('Paginates pinned and unpinned sticky notes across viewports', TEST_TAG_REGRESSION, () => {
        for (let i = 1; i <= 5; i++) {
            seed('notes', { title: `Pinned ${i}`, body: `Body ${i}`, pinned: true });
            seed('notes', { title: `Note ${i}`, body: `Text ${i}`, pinned: false });
        }

        appPage.visit('/notes');
        // A computer has one run of spreads for both areas, with one pager.
        notesPage.checkZone('pinned', { titles: ['Pinned 1', 'Pinned 2', 'Pinned 3', 'Pinned 4'], pager: false });
        notesPage.checkZone('all', { titles: ['Note 1', 'Note 2', 'Note 3', 'Note 4'], pager: '1/2' });

        notesPage.configureNotes({ turn: { zone: 'all', dir: 'next' } });
        notesPage.checkZone('pinned', { titles: ['Pinned 5'] });
        notesPage.checkZone('all', { titles: ['Note 5'], pager: '2/2' });
        notesPage.configureNotes({ turn: { zone: 'all', dir: 'prev' } });
        notesPage.checkZone('all', { pager: '1/2' });

        // The notebook has one pager too, and writes what is left of each list on pages of its own.
        cy.viewport(768, 1024);
        appPage.checkBook({ mode: 'tablet' });
        notesPage.checkZone('pinned', { titles: ['Pinned 1', 'Pinned 2'], pager: false });
        notesPage.checkZone('all', { titles: ['Note 1', 'Note 2', 'Note 3', 'Note 4'], pager: '1/3' });
        notesPage.configureNotes({ turn: { zone: 'all', dir: 'next' } });
        notesPage.checkZone('pinned', { titles: ['Pinned 3', 'Pinned 4', 'Pinned 5'] });
        notesPage.configureNotes({ turn: { zone: 'all', dir: 'next' } });
        notesPage.checkZone('all', { titles: ['Note 5'] });
        notesPage.configureNotes({ turn: { zone: 'all', dir: 'prev' } });
        notesPage.configureNotes({ turn: { zone: 'all', dir: 'prev' } });
        notesPage.checkZone('all', { pager: '1/3' });

        cy.viewport(390, 844);
        appPage.checkBook({ mode: 'phone' });
        notesPage.checkZone('pinned', { titles: ['Pinned 1'] });
        notesPage.checkZone('all', { titles: ['Note 1', 'Note 2'], pager: '1/5' });
        notesPage.configureNotes({ turn: { zone: 'all', dir: 'next' } });
        notesPage.checkZone('pinned', { titles: ['Pinned 2', 'Pinned 3'] });
        notesPage.configureNotes({ turn: { zone: 'all', dir: 'next' } });
        notesPage.checkZone('pinned', { titles: ['Pinned 4', 'Pinned 5'] });
        notesPage.configureNotes({ turn: { zone: 'all', dir: 'next' } });
        notesPage.checkZone('all', { titles: ['Note 3', 'Note 4'] });
        notesPage.configureNotes({ turn: { zone: 'all', dir: 'next' } });
        notesPage.checkZone('all', { titles: ['Note 5'] });
    });

    /**
     * Test Description: An order saved by the old look still applies.
     */
    it('Keeps the order from before the new look', TEST_TAG_REGRESSION, () => {
        seed('notes', { title: 'First', body: '', pinned: false }).then(({ id: first }) => {
            seed('notes', { title: 'Second', body: '', pinned: false }).then(({ id: second }) => {
                cy.getCookie('workspace').then((cookie) => {
                    appPage.visit('/notes');
                    notesPage.checkZone('all', { titles: ['First', 'Second'] });
                    cy.window().then((win) => {
                        win.localStorage.setItem(
                            `daybook:note-order:${cookie!.value}`,
                            JSON.stringify([second, first]),
                        );
                    });
                });
            });
        });
        cy.reload();
        notesPage.checkZone('all', { titles: ['Second', 'First'] });

        notesPage.configureNotes({ drag: { from: 'First', to: 'Second' } });
        notesPage.checkZone('all', { titles: ['First', 'Second'] });
        cy.reload();
        notesPage.checkZone('all', { titles: ['First', 'Second'] });
    });

    /**
     * Test Description: Edits from two windows are both kept.
     */
    it('Keeps what another window changed in a field left alone', TEST_TAG_REGRESSION, () => {
        seed('notes', { title: 'Plan', body: 'Old text', pinned: false }).then(({ id }) => {
            appPage.visit('/notes');
            notesPage.openNote('Plan');
            cy.request('PATCH', `/api/notes/${id}`, { title: 'Better plan' });

            modalPage.configureNote({ body: 'New text' });
            modalPage.submit();

            notesPage.checkZone('all', { titles: ['Better plan'] });
            notesPage.checkNote('Better plan', { body: 'New text' });
        });
    });

    /**
     * Test Description: A note keeps its color when another note before it is pinned.
     */
    it('Keeps the color of a note when others move', TEST_TAG_REGRESSION, () => {
        seed('notes', { title: 'First', body: '', pinned: false });
        seed('notes', { title: 'Second', body: '', pinned: false });

        appPage.visit('/notes');
        notesPage.checkNote('Second', {
            /**
             * Moves the note by pinning the one before it.
             */
            keepsColorThrough: () => {
                notesPage.configureNotes({ pin: ['First'] });
                notesPage.checkZone('all', { titles: ['Second'] });
            },
        });
    });

    /**
     * Test Description: Reads all twenty lines of a note without opening the editor, and folds it again.
     */
    it('Shows the whole of a long note', TEST_TAG_REGRESSION, () => {
        const body = Array.from({ length: 20 }, (_, index) => `Line ${index + 1}`).join('\n');
        seed('notes', { title: 'Long', body, pinned: false });

        appPage.visit('/notes');
        notesPage.checkNote('Long', { body });
        notesPage.checkLongText({ isWhole: false, button: 'Read more' });
        notesPage.showWholeText(true);
        notesPage.showWholeText(false);

        notesPage.configureNotes({ search: 'nothing' });
        notesPage.checkLongText({ button: null });
    });
});
