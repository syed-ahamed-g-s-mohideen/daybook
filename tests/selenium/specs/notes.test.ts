import { NotesPage } from '../pages/notesPage/notesPage';
import { useBrowser } from '../utils/hooks';

describe('Notes', () => {
    const browser = useBrowser();

    // Test Description: a pinned note moves to the top and stays there, search follows edited text, and a
    // deleted note is gone after a reload.
    it('pins, searches, edits and deletes notes', async () => {
        const notes = new NotesPage(browser());

        await notes.open();
        await notes.addNote('Recipe', 'Soak the lentils overnight');
        await notes.addNote('Garden', 'Water the basil');
        await notes.verifyShown(['Recipe', 'Garden']);

        await notes.pin('Garden');
        await notes.verifyShown(['Garden', 'Recipe']);
        await browser().navigate().refresh();
        await notes.verifyShown(['Garden', 'Recipe']);

        await notes.search('LENTILS');
        await notes.verifyShown(['Recipe']);
        await notes.search('saffron');
        await notes.verifyNothingShown();
        await notes.search('');
        await notes.verifyShown(['Garden', 'Recipe']);

        await notes.editBody('Recipe', 'Add saffron at the end');
        await notes.verifyBody('Recipe', 'Add saffron at the end');
        await notes.search('saffron');
        await notes.verifyShown(['Recipe']);
        await notes.search('lentils');
        await notes.verifyNothingShown();

        await notes.search('');
        await notes.deleteNote('Garden');
        await notes.verifyShown(['Recipe']);
        await browser().navigate().refresh();
        await notes.verifyShown(['Recipe']);
    });
});
