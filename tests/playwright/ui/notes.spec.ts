import { NotesPage } from '@pw/pages/notesPage/notesPage';
import type { Api } from '@pw/utils/api';
import { expect, test } from '@pw/fixtures/test';

const seedNotes = async (api: Api) => {
    await api.add('notes', { title: 'Recipes', body: 'Lentil soup', pinned: false });
    await api.add('notes', { title: 'Movies', body: 'Two to watch', pinned: false });
};

// Test Description: a note is added and is still there after a reload.
test('a note can be added', { tag: '@smoke' }, async ({ page }) => {
    const notes = new NotesPage(page);
    await notes.open();

    await notes.save('Door code', 'Ask at the desk');
    await expect(notes.selectors.note('Door code')).toContainText('Ask at the desk');
    await expect(notes.selectors.titleInput).toHaveValue('');

    await page.reload();
    await notes.verifyTitles(['Door code']);
});

// Test Description: a note needs no text.
test('a note can be only a title', { tag: '@regression' }, async ({ page }) => {
    const notes = new NotesPage(page);
    await notes.open();

    await notes.save('Buy stamps', '');

    await notes.verifyTitles(['Buy stamps']);
    await expect(notes.selectors.error).toBeHidden();
});

// Test Description: search looks in titles and text, ignoring case.
test('notes can be searched', { tag: '@regression' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.open();

    await notes.search('LENTIL');
    await notes.verifyTitles(['Recipes']);
    await notes.search('movies');
    await notes.verifyTitles(['Movies']);
    await notes.search('nothing like this');
    await expect(notes.selectors.empty).toHaveText('No notes to show.');
});

// Test Description: a pinned note moves to the top and goes back when unpinned.
test('a pinned note comes first', { tag: '@regression' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.open();

    await notes.pin('Movies');
    await notes.verifyTitles(['Movies', 'Recipes']);
    expect(await api.list('notes')).toMatchObject([{ pinned: false }, { title: 'Movies', pinned: true }]);
    await notes.unpin('Movies');
    await notes.verifyTitles(['Recipes', 'Movies']);
    expect(await api.list('notes')).toMatchObject([{ pinned: false }, { pinned: false }]);
});

// Test Description: editing loads the note into the form and saves over it.
test('a note can be edited', { tag: '@smoke' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.open();

    await notes.edit('Recipes');
    await expect(notes.selectors.editorHeading).toHaveText('Edit note');
    await expect(notes.selectors.bodyInput).toHaveValue('Lentil soup');
    await notes.save('Recipes', 'Tomato soup');

    await expect(notes.selectors.note('Recipes')).toContainText('Tomato soup');
    await expect(notes.selectors.editorHeading).toHaveText('New note');
    expect(await api.list('notes')).toHaveLength(2);
});

// Test Description: editing a pinned note keeps it pinned and keeps its line breaks.
test('an edit keeps the pin', { tag: '@regression' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.open();
    await notes.pin('Movies');
    await expect(notes.selectors.unpin('Movies')).toBeVisible();

    await notes.edit('Movies');
    await notes.save('Films', 'First\nSecond');

    await notes.verifyTitles(['Films', 'Recipes']);
    await expect(notes.selectors.unpin('Films')).toBeVisible();
    expect((await api.list('notes'))[1]).toMatchObject({ title: 'Films', body: 'First\nSecond', pinned: true });
});

// Test Description: a refused edit stays open with the typed text and the note unchanged.
test('a refused edit keeps what was typed', { tag: '@regression' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.open();
    await notes.edit('Recipes');

    await notes.save('   ', 'Half written');

    await expect(notes.selectors.error).toContainText('title:');
    await expect(notes.selectors.editorHeading).toHaveText('Edit note');
    await expect(notes.selectors.bodyInput).toHaveValue('Half written');
    await expect(notes.selectors.note('Recipes')).toContainText('Lentil soup');
});

// Test Description: a deleted note leaves the page and the saved list, and the other note stays.
test('a note can be deleted', { tag: '@regression' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.open();

    await notes.deleteNote('Recipes');

    await notes.verifyTitles(['Movies']);
    expect(await api.list('notes')).toMatchObject([{ title: 'Movies', body: 'Two to watch' }]);
});

// Test Description: deleting the note that is open in the editor should empty the editor.
test('closes the editor when its note is deleted', { tag: '@regression' }, async ({ page, api }) => {
    await seedNotes(api);
    const notes = new NotesPage(page);
    await notes.open();
    await notes.edit('Recipes');

    await notes.deleteNote('Recipes');
    await notes.verifyTitles(['Movies']);

    await expect(notes.selectors.editorHeading).toHaveText('New note');
});

// Test Description: sticky notes can be dragged to reorder and keep their new order after reload.
test('sticky notes can be reordered by dragging', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('notes', { title: 'Alpha', body: 'One', pinned: false });
    await api.add('notes', { title: 'Beta', body: 'Two', pinned: false });
    await api.add('notes', { title: 'Gamma', body: 'Three', pinned: false });
    const notes = new NotesPage(page);
    await notes.open();

    await notes.selectors.note('Gamma').dragTo(notes.selectors.note('Alpha'));
    await notes.verifyTitles(['Gamma', 'Alpha', 'Beta']);

    await page.reload();
    await notes.verifyTitles(['Gamma', 'Alpha', 'Beta']);
});

// Test Description: editing a note far down the page takes the person to the editor.
test('editing a note brings the editor into view', { tag: '@regression' }, async ({ page, api }) => {
    for (const title of ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight']) {
        await api.add('notes', { title, body: 'Text', pinned: false });
    }
    const notes = new NotesPage(page);
    await notes.open();

    await notes.edit('Eight');

    await expect(notes.selectors.titleInput).toBeFocused();
    await expect(notes.selectors.titleInput).toBeInViewport();
});
