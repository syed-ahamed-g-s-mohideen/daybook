import appPage from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import notesPage from '@support/pages/notesPage/notesPage';
import { seed } from '@support/utils/api';
import { returnToWindow } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Chapter 04: Notes', () => {
    /**
     * Test Description: Adds a sticky note with a chosen color, edits it, pins and unpins it, and deletes it.
     */
    it('Creates, edits, pins, unpins, and deletes sticky notes', TEST_TAG_SMOKE, () => {
        notesPage.open();
        notesPage.verifyZone('pinned', { text: 'Click the pin icon on any sticker to keep it here.' });

        notesPage.openNewNoteModal();
        modalPage.fillNote({ title: 'Book list', body: 'Borrow two.{enter}Return in May.', colorIdx: 2 });
        modalPage.submit();
        notesPage.verifyZone('all', { titles: ['Book list'] });

        cy.request('/api/notes').then(({ body }) => {
            const note = body[0];
            notesPage.editNote(note.id);
            modalPage.verifyOpen('Edit Sticker Note');
            modalPage.fillNote({ title: 'Reading list', body: 'Updated body', colorIdx: 1 });
            modalPage.submit();
            notesPage.verifyZone('all', { titles: ['Reading list'] });

            notesPage.togglePin(note.id);
            notesPage.verifyZone('pinned', { titles: ['Reading list'] });
            notesPage.verifyZone('all', { text: 'All your notes are pinned' });

            notesPage.togglePin(note.id);
            notesPage.verifyZone('all', { titles: ['Reading list'] });

            notesPage.deleteNote(note.id);
            notesPage.verifyZone('all', { titles: [] });
        });
    });

    /**
     * Test Description: Filters pinned and unpinned sticky notes by case-insensitive title or body search.
     */
    it('Searches across pinned and unpinned notes and handles no matches', TEST_TAG_REGRESSION, () => {
        seed('notes', { title: 'Pinned Idea', body: 'Solar charger', pinned: true });
        seed('notes', { title: 'Weekend Plan', body: 'Cycle to the lake.', pinned: false });

        notesPage.open();
        notesPage.verifyZone('pinned', { titles: ['Pinned Idea'] });
        notesPage.verifyZone('all', { titles: ['Weekend Plan'] });

        notesPage.search('LAKE');
        notesPage.verifyZone('pinned', { titles: [] });
        notesPage.verifyZone('all', { titles: ['Weekend Plan'] });

        notesPage.search('mountain');
        notesPage.verifyZone('all', { text: 'No matching notes found.' });

        notesPage.search('');
        notesPage.verifyZone('pinned', { titles: ['Pinned Idea'] });
        notesPage.verifyZone('all', { titles: ['Weekend Plan'] });
    });

    /**
     * Test Description: Reorders sticky notes by dragging onto another note or zone background, including pinning/unpinning via drag.
     */
    it('Reorders and pins/unpins notes via drag and drop', TEST_TAG_REGRESSION, () => {
        let idA = '';
        let idB = '';
        let idC = '';

        seed('notes', { title: 'Alpha', body: 'First', pinned: false }).then(({ id }) => {
            idA = id;
            seed('notes', { title: 'Beta', body: 'Second', pinned: false }).then(({ id: next }) => {
                idB = next;
                seed('notes', { title: 'Gamma', body: 'Third', pinned: false }).then(({ id: third }) => {
                    idC = third;
                });
            });
        });

        notesPage.open();
        cy.then(() => {
            notesPage.dropWithoutDrag('pinned');
            notesPage.dropWithoutDrag('all');
            notesPage.dropWithoutDrag(idA);

            notesPage.dragNote(idC, idA);
            notesPage.verifyZone('all', { titles: ['Gamma', 'Alpha', 'Beta'] });

            notesPage.dragNote(idB, 'pinned');
            notesPage.verifyZone('pinned', { titles: ['Beta'] });
            notesPage.verifyZone('all', { titles: ['Gamma', 'Alpha'] });

            notesPage.editNote(idB);
            modalPage.verifyOpen('Edit Sticker Note');
            modalPage.submit();

            notesPage.dragNote(idC, idB);
            notesPage.verifyZone('pinned', { titles: ['Gamma', 'Beta'] });

            notesPage.dragNote(idB, 'all');
            notesPage.verifyZone('pinned', { titles: ['Gamma'] });
            notesPage.verifyZone('all', { titles: ['Alpha', 'Beta'] });
        });
    });

    /**
     * Test Description: Deletes a note in another window while it is being dragged, and verifies that dropping it changes nothing.
     */
    it('Ignores the drop of a note that another window has deleted', TEST_TAG_REGRESSION, () => {
        seed('notes', { title: 'Stays', body: 'First', pinned: false });
        seed('notes', { title: 'Goes', body: 'Second', pinned: false }).then(({ id }) => {
            notesPage.open();
            notesPage.pickUpNote(id);
            cy.request('DELETE', `/api/notes/${id}`);
            returnToWindow();
            notesPage.verifyZone('all', { titles: ['Stays'] });

            notesPage.dropWithoutDrag('pinned');
        });

        notesPage.verifyZone('pinned', { titles: [] });
        notesPage.verifyZone('all', { titles: ['Stays'] });
        appPage.verifyError();
    });

    /**
     * Test Description: Paginates both Pinned Notes and All Notes across PC, tablet, and phone viewports.
     */
    it('Paginates pinned and unpinned sticky notes across viewports', TEST_TAG_REGRESSION, () => {
        for (let i = 1; i <= 5; i++) {
            seed('notes', { title: `Pinned ${i}`, body: `Body ${i}`, pinned: true });
            seed('notes', { title: `Note ${i}`, body: `Text ${i}`, pinned: false });
        }

        notesPage.open();
        notesPage.verifyZone('pinned', { pager: '1/2' });
        notesPage.verifyZone('all', { pager: '1/2' });
        notesPage.turnPage('pinned', 'next');
        notesPage.verifyZone('pinned', { pager: '2/2' });
        notesPage.turnPage('pinned', 'prev');
        notesPage.verifyZone('pinned', { pager: '1/2' });

        notesPage.turnPage('notes', 'next');
        notesPage.verifyZone('all', { pager: '2/2' });
        notesPage.turnPage('notes', 'prev');
        notesPage.verifyZone('all', { pager: '1/2' });

        cy.viewport(768, 1024);
        appPage.verifyMode('tablet');
        notesPage.verifyZone('pinned', { pager: '1/3' });

        cy.viewport(390, 844);
        appPage.verifyMode('phone');
        notesPage.verifyZone('pinned', { pager: '1/5' });
    });

    /**
     * Test Description: Uses the order that was saved before the book had its new look, until the notes are moved again.
     */
    it('Keeps the order from before the new look', TEST_TAG_REGRESSION, () => {
        seed('notes', { title: 'First', body: '', pinned: false }).then(({ id: first }) => {
            seed('notes', { title: 'Second', body: '', pinned: false }).then(({ id: second }) => {
                cy.getCookie('workspace').then((cookie) => {
                    notesPage.open();
                    notesPage.verifyZone('all', { titles: ['First', 'Second'] });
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
        notesPage.verifyZone('all', { titles: ['Second', 'First'] });

        cy.request('/api/notes').then(({ body }) => {
            const idOf = (title: string) => body.find((note: { title: string }) => note.title === title).id;
            notesPage.dragNote(idOf('First'), idOf('Second'));
        });
        notesPage.verifyZone('all', { titles: ['First', 'Second'] });
        cy.reload();
        notesPage.verifyZone('all', { titles: ['First', 'Second'] });
    });

    /**
     * Test Description: Saves the text of a note while another window has changed its title. Both changes are kept.
     */
    it('Keeps what another window changed in a field left alone', TEST_TAG_REGRESSION, () => {
        seed('notes', { title: 'Plan', body: 'Old text', pinned: false }).then(({ id }) => {
            notesPage.open();
            notesPage.editNote(id);
            cy.request('PATCH', `/api/notes/${id}`, { title: 'Better plan' });

            modalPage.fillNote({ body: 'New text' });
            modalPage.submit();

            modalPage.verifyClosed();
            notesPage.verifyZone('all', { titles: ['Better plan'], text: 'New text' });
        });
    });

    /**
     * Test Description: A note keeps its color when another note before it is pinned.
     */
    it('Keeps the color of a note when others move', TEST_TAG_REGRESSION, () => {
        seed('notes', { title: 'First', body: '', pinned: false }).then(({ id: first }) => {
            seed('notes', { title: 'Second', body: '', pinned: false }).then(({ id: second }) => {
                notesPage.open();
                notesPage.colorOf(second).then((color) => {
                    notesPage.togglePin(first);
                    notesPage.verifyZone('all', { titles: ['Second'] });
                    notesPage.colorOf(second).should('equal', color);
                });
            });
        });
    });

    /**
     * Test Description: Reads all twenty lines of a note without opening the editor, and folds it again.
     */
    it('Shows the whole of a long note', TEST_TAG_REGRESSION, () => {
        const body = Array.from({ length: 20 }, (_, index) => `Line ${index + 1}`).join('\n');
        seed('notes', { title: 'Long', body, pinned: false });

        notesPage.open();
        notesPage.verifyWholeText(false);
        notesPage.verifyReadButton('Read more');
        notesPage.toggleWholeText();
        notesPage.verifyWholeText(true);
        notesPage.verifyReadButton('Show less');
        notesPage.toggleWholeText();
        notesPage.verifyWholeText(false);

        notesPage.search('nothing');
        notesPage.verifyReadButton(null);
    });
});
