import { NotesPage } from '@pw/pages/notesPage/notesPage';
import type { Api } from '@pw/utils/api';
import { expect, test } from '@pw/fixtures/test';

const seedNotes = async (api: Api) => {
    await api.add('notes', { title: 'Recipes', body: 'Lentil soup', pinned: false });
    await api.add('notes', { title: 'Movies', body: 'Two to watch', pinned: false });
};

// Test Description: a sticky note is added via modal and persists after a reload.
test('a note can be added', { tag: '@smoke' }, async ({ page }) => {
    const notes = new NotesPage(page);
    await notes.open();

    await notes.addNote('Door code', 'Ask at the desk', 2);
    await expect(notes.selectors.note('Door code')).toContainText('Ask at the desk');

    await page.reload();
    await notes.verifyAllTitles(['Door code']);
});

// Test Description: a note needs only a title and no body text.
test('a note can be only a title', { tag: '@regression' }, async ({ page }) => {
    const notes = new NotesPage(page);
    await notes.open();

    await notes.addNote('Buy stamps', '');

    await notes.verifyAllTitles(['Buy stamps']);
    await expect(notes.selectors.error).toBeHidden();
});

// Test Description: search filters both zones across titles and bodies, ignoring case.
test('notes can be searched', { tag: '@regression' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.open();

    await notes.search('LENTIL');
    await notes.verifyAllTitles(['Recipes']);
    await notes.search('movies');
    await notes.verifyAllTitles(['Movies']);
    await notes.search('nothing like this');
    await expect(notes.selectors.allZone).toContainText('No matching notes found.');
});

// Test Description: pinning moves a note to Pinned Notes and unpinning moves it back to All Notes.
test('a pinned note moves to Pinned Notes', { tag: '@regression' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.open();

    await notes.togglePin('Movies');
    await notes.verifyPinnedTitles(['Movies']);
    await notes.verifyAllTitles(['Recipes']);
    expect(await api.list('notes')).toMatchObject([{ pinned: false }, { title: 'Movies', pinned: true }]);

    await notes.togglePin('Movies');
    await notes.verifyPinnedTitles([]);
    await notes.verifyAllTitles(['Recipes', 'Movies']);
});

// Test Description: editing loads the note into the modal and updates it in place.
test('a note can be edited', { tag: '@smoke' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.open();

    await notes.openEdit('Recipes');
    await expect(notes.selectors.modalHeading).toHaveText('Edit Sticker Note');
    await expect(notes.selectors.noteBodyInput).toHaveValue('Lentil soup');
    await notes.selectors.noteBodyInput.fill('Tomato soup');
    await notes.selectors.modalSubmit.click();

    await expect(notes.selectors.note('Recipes')).toContainText('Tomato soup');
    expect(await api.list('notes')).toHaveLength(2);
});

// Test Description: editing a pinned note preserves its pinned state and line breaks.
test('an edit keeps the pin', { tag: '@regression' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.open();
    await notes.togglePin('Movies');
    await expect(notes.selectors.pinButton('Movies')).toHaveAttribute('aria-pressed', 'true');

    await notes.saveEdit('Movies', 'Films', 'First\nSecond');

    await notes.verifyPinnedTitles(['Films']);
    await notes.verifyAllTitles(['Recipes']);
    expect((await api.list('notes'))[1]).toMatchObject({ title: 'Films', body: 'First\nSecond', pinned: true });
});

// Test Description: a refused edit keeps the modal open with the typed body and leaves the note unchanged.
test('a refused edit keeps what was typed', { tag: '@regression' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.open();

    await notes.saveEdit('Recipes', '   ', 'Half written');

    await expect(notes.selectors.modalError).toContainText('title:');
    await expect(notes.selectors.modalHeading).toHaveText('Edit Sticker Note');
    await expect(notes.selectors.noteBodyInput).toHaveValue('Half written');
    await expect(notes.selectors.note('Recipes')).toContainText('Lentil soup');
});

// Test Description: deleting a note removes it from the board and storage.
test('a note can be deleted', { tag: '@regression' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.open();

    await notes.deleteNote('Recipes');

    await notes.verifyAllTitles(['Movies']);
    expect(await api.list('notes')).toMatchObject([{ title: 'Movies', body: 'Two to watch' }]);
});

// Test Description: sticky notes can be dragged to reorder and keep their new order after reload.
test('sticky notes can be reordered by dragging', { tag: '@regression' }, async ({ page, api }, testInfo) => {
    // eslint-disable-next-line playwright/no-skipped-test -- phone shows only 2 unpinned notes per page
    test.skip(testInfo.project.name === 'phone', 'phone paginates All Notes to 2 per page');
    await api.add('notes', { title: 'Alpha', body: 'One', pinned: false });
    await api.add('notes', { title: 'Beta', body: 'Two', pinned: false });
    await api.add('notes', { title: 'Gamma', body: 'Three', pinned: false });
    const notes = new NotesPage(page);
    await notes.open();

    await notes.selectors.note('Gamma').dragTo(notes.selectors.note('Alpha'));
    await notes.verifyAllTitles(['Gamma', 'Alpha', 'Beta']);

    await page.reload();
    await notes.verifyAllTitles(['Gamma', 'Alpha', 'Beta']);
});
