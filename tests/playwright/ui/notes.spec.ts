import { NotesPage } from '@pw/pages/notesPage/notesPage';
import type { Api } from '@pw/utils/api';
import { expect, test } from '@pw/fixtures/test';

/**
 * Adds the notes that the tests of this file start from.
 * @param api - The API of the workspace.
 */
const seedNotes = async (api: Api) => {
    await api.add('notes', { title: 'Recipes', body: 'Lentil soup', pinned: false });
    await api.add('notes', { title: 'Movies', body: 'Two to watch', pinned: false });
};

// Test Description: a sticky note is added via modal and persists after a reload.
test('a note can be added', { tag: '@smoke' }, async ({ page, api }) => {
    const notes = new NotesPage(page);
    await notes.visit('/notes');

    await notes.addNote({ title: 'Door code', body: 'Ask at the desk', color: 2 });
    await notes.checkNote('Door code', { body: 'Ask at the desk', isPinned: false });

    await page.reload();
    await notes.checkZone('all', { titles: ['Door code'] });
    await notes.openNote('Door code');
    await notes.modal.checkNoteForm({ title: 'Door code', body: 'Ask at the desk', color: 2 });
    expect(await api.list('notes')).toMatchObject([{ title: 'Door code', body: 'Ask at the desk' }]);
});

// Test Description: a note needs only a title and no body text.
test('a note can be only a title', { tag: '@regression' }, async ({ page }) => {
    const notes = new NotesPage(page);
    await notes.visit('/notes');

    await notes.addNote({ title: 'Buy stamps', body: '' });

    await notes.checkZone('all', { titles: ['Buy stamps'] });
    await notes.checkNote('Buy stamps', { body: '' });
    await notes.checkPage({ error: false });
});

// Test Description: search filters both zones across titles and bodies, ignoring case.
test('notes can be searched', { tag: '@regression' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.visit('/notes');

    await notes.configureNotes({ search: 'LENTIL' });
    await notes.checkZone('all', { titles: ['Recipes'] });
    await notes.configureNotes({ search: 'movies' });
    await notes.checkZone('all', { titles: ['Movies'] });
    await notes.configureNotes({ search: 'nothing like this' });
    await notes.checkZone('all', { titles: [], text: 'No matching notes found.' });
    await notes.configureNotes({ search: '' });
    await notes.checkZone('all', { titles: ['Recipes', 'Movies'] });
});

// Test Description: pinning and unpinning move a note.
test('a pinned note moves to Pinned Notes', { tag: '@regression' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.visit('/notes');

    await notes.configureNotes({ pin: ['Movies'] });
    await notes.checkZone('pinned', { titles: ['Movies'] });
    await notes.checkZone('all', { titles: ['Recipes'] });
    await notes.checkNote('Movies', { isPinned: true });
    expect(await api.list('notes')).toMatchObject([{ pinned: false }, { title: 'Movies', pinned: true }]);

    await notes.configureNotes({ unpin: ['Movies'] });
    await notes.checkZone('pinned', { titles: [] });
    await notes.checkZone('all', { titles: ['Recipes', 'Movies'] });
    await notes.checkNote('Movies', { isPinned: false });
});

// Test Description: editing loads the note into the modal and updates it in place.
test('a note can be edited', { tag: '@smoke' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.visit('/notes');

    await notes.openNote('Recipes');
    await notes.modal.checkNoteForm({ body: 'Lentil soup' });
    await notes.modal.configureNote({ body: 'Tomato soup' });
    await notes.modal.submit();

    await notes.checkNote('Recipes', { body: 'Tomato soup' });
    await notes.checkZone('all', { titles: ['Recipes', 'Movies'] });
    expect(await api.list('notes')).toMatchObject([{ body: 'Tomato soup' }, { body: 'Two to watch' }]);
});

// Test Description: editing a pinned note preserves its pinned state and line breaks.
test('an edit keeps the pin', { tag: '@regression' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.visit('/notes');
    await notes.configureNotes({ pin: ['Movies'] });
    await notes.checkNote('Movies', { isPinned: true });

    await notes.editNote('Movies', { title: 'Films', body: 'First\nSecond' });

    await notes.checkZone('pinned', { titles: ['Films'] });
    await notes.checkZone('all', { titles: ['Recipes'] });
    await notes.checkNote('Films', { isPinned: true });
    expect((await api.list('notes'))[1]).toMatchObject({ title: 'Films', body: 'First\nSecond', pinned: true });
});

// Test Description: a refused edit keeps the typed body.
test('a refused edit keeps what was typed', { tag: '@regression' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.visit('/notes');

    await notes.openNote('Recipes');
    await notes.modal.configureNote({ title: '   ', body: 'Half written' });
    await notes.modal.submit({ heading: 'Edit Sticker Note', error: 'title:' });
    await notes.modal.checkNoteForm({ title: '   ', body: 'Half written' });
    await notes.checkNote('Recipes', { body: 'Lentil soup' });
    expect(await api.list('notes')).toMatchObject([{ title: 'Recipes', body: 'Lentil soup' }, {}]);
});

// Test Description: deleting a note removes it from the board and storage.
test('a note can be deleted', { tag: '@regression' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.visit('/notes');

    await notes.configureNotes({ remove: ['Recipes'] });

    await notes.checkZone('all', { titles: ['Movies'] });
    expect(await api.list('notes')).toMatchObject([{ title: 'Movies', body: 'Two to watch' }]);
});

// Test Description: a dragged order survives a reload.
test('sticky notes can be reordered by dragging', { tag: '@regression' }, async ({ page, api }, testInfo) => {
    // eslint-disable-next-line playwright/no-skipped-test -- phone shows only 2 unpinned notes per page
    test.skip(testInfo.project.name === 'phone', 'phone paginates All Notes to 2 per page');
    await api.add('notes', { title: 'Alpha', body: 'One', pinned: false });
    await api.add('notes', { title: 'Beta', body: 'Two', pinned: false });
    await api.add('notes', { title: 'Gamma', body: 'Three', pinned: false });
    const notes = new NotesPage(page);
    await notes.visit('/notes');

    await notes.configureNotes({ drag: { from: 'Gamma', to: 'Alpha' } });
    await notes.checkZone('all', { titles: ['Gamma', 'Alpha', 'Beta'] });

    await page.reload();
    await notes.checkZone('all', { titles: ['Gamma', 'Alpha', 'Beta'] });
});
