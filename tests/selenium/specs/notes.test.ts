import { NotesPage } from '../pages/notesPage/notesPage';
import { useBrowser } from '../utils/hooks';

describe('Notes', () => {
    const browser = useBrowser();

    // Test Description: sticky notes added via the modal appear in All Notes, move to Pinned Notes when
    // pinned, stay pinned over reload, filter by case-insensitive search across edits, and delete cleanly.
    it('pins, searches, edits and deletes sticky notes', async () => {
        const notes = new NotesPage(browser());

        await notes.open();
        await notes.addNote({ title: 'Recipe', body: 'Soak the lentils overnight', color: 0 });
        await notes.addNote({ title: 'Garden', body: 'Water the basil', color: 1 });
        await notes.checkZone('pinned', { titles: [] });
        await notes.checkZone('all', { titles: ['Recipe', 'Garden'] });
        await notes.checkNote('Recipe', { body: 'Soak the lentils overnight', isPinned: false });

        await notes.configureNotes({ pin: ['Garden'] });
        await notes.checkZone('pinned', { titles: ['Garden'] });
        await notes.checkZone('all', { titles: ['Recipe'] });
        await notes.checkNote('Garden', { body: 'Water the basil', isPinned: true });

        await browser().navigate().refresh();
        await notes.checkZone('pinned', { titles: ['Garden'] });
        await notes.checkZone('all', { titles: ['Recipe'] });

        await notes.configureNotes({ search: 'LENTILS' });
        await notes.checkZone('pinned', { titles: [] });
        await notes.checkZone('all', { titles: ['Recipe'] });
        await notes.configureNotes({ search: 'saffron' });
        await notes.checkZone('pinned', { titles: [] });
        await notes.checkZone('all', { titles: [], text: 'No matching notes' });
        await notes.configureNotes({ search: '' });
        await notes.checkZone('pinned', { titles: ['Garden'] });
        await notes.checkZone('all', { titles: ['Recipe'] });

        // every way of leaving a dialog that was typed into asks first
        await notes.addNote({ title: 'Draft', body: 'Not saved' }, { submit: false });
        await notes.modal.dismiss({ by: 'cross', discard: false });
        await notes.modal.dismiss({ by: 'device', discard: false });
        await notes.modal.dismiss({ by: 'backdrop', discard: false });
        await notes.modal.checkNoteForm({ title: 'Draft', body: 'Not saved' });
        await notes.modal.dismiss({ by: 'cancel', discard: true });
        await notes.checkZone('all', { titles: ['Recipe'] });

        await notes.editNote('Recipe', { body: 'Add saffron at the end' });
        await notes.checkNote('Recipe', { body: 'Add saffron at the end', isPinned: false });
        await notes.configureNotes({ search: 'saffron' });
        await notes.checkZone('all', { titles: ['Recipe'] });
        await notes.configureNotes({ search: 'lentils' });
        await notes.checkZone('all', { titles: [], text: 'No matching notes' });

        await notes.configureNotes({ search: '' });
        await notes.configureNotes({ remove: ['Garden'] });
        await notes.checkZone('pinned', { titles: [] });
        await notes.checkZone('all', { titles: ['Recipe'] });
        await browser().navigate().refresh();
        await notes.checkZone('all', { titles: ['Recipe'] });
        await notes.checkNote('Recipe', { body: 'Add saffron at the end' });
    });
});
