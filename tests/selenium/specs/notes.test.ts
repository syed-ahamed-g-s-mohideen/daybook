import { NotesPage } from '../pages/notesPage/notesPage';
import { useBrowser } from '../utils/hooks';

describe('Notes', () => {
    const browser = useBrowser();

    // Test Description: sticky notes added via the modal appear in All Notes, move to Pinned Notes when
    // pinned, stay pinned over reload, filter by case-insensitive search across edits, and delete cleanly.
    it('pins, searches, edits and deletes sticky notes', async () => {
        const notes = new NotesPage(browser());

        await notes.open();
        await notes.addNote('Recipe', 'Soak the lentils overnight', 0);
        await notes.addNote('Garden', 'Water the basil', 1);
        await notes.verifyPinned([]);
        await notes.verifyUnpinned(['Recipe', 'Garden']);

        await notes.togglePin('Garden');
        await notes.verifyPinned(['Garden']);
        await notes.verifyUnpinned(['Recipe']);

        await browser().navigate().refresh();
        await notes.verifyPinned(['Garden']);
        await notes.verifyUnpinned(['Recipe']);

        await notes.search('LENTILS');
        await notes.verifyPinned([]);
        await notes.verifyUnpinned(['Recipe']);
        await notes.search('saffron');
        await notes.verifyNoMatches();
        await notes.search('');
        await notes.verifyPinned(['Garden']);
        await notes.verifyUnpinned(['Recipe']);

        await notes.editBody('Recipe', 'Add saffron at the end');
        await notes.verifyBody('Recipe', 'Add saffron at the end');
        await notes.search('saffron');
        await notes.verifyUnpinned(['Recipe']);
        await notes.search('lentils');
        await notes.verifyNoMatches();

        await notes.search('');
        await notes.deleteNote('Garden');
        await notes.verifyPinned([]);
        await notes.verifyUnpinned(['Recipe']);
        await browser().navigate().refresh();
        await notes.verifyUnpinned(['Recipe']);
    });
});
