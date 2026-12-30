import notesPage from '@support/pages/notesPage/notesPage';
import { seed } from '@support/utils/api';
import { failRequest, holdRequest, returnToWindow, verifyOneRequestHeld } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Notes', () => {
    const FIRST_NOTE = 'Book list';
    const SECOND_NOTE = 'Weekend ideas';

    /** Adds the two notes most tests start with. */
    const seedNotes = () => {
        seed('notes', { title: FIRST_NOTE, body: 'Borrow two from the library.', pinned: false });
        seed('notes', { title: SECOND_NOTE, body: 'Cycle to the lake.', pinned: false });
    };

    /**
     * Test Description: Adds a note of two lines, edits and deletes it.
     */
    it('Adds, edits and deletes a note', TEST_TAG_SMOKE, () => {
        notesPage.open();
        notesPage.verifyNoNotes();

        // --- Step 1: Add a note; the line break is kept ---
        notesPage.add(FIRST_NOTE, 'Borrow two.{enter}Return in May.');
        notesPage.verifyNotes([FIRST_NOTE]);
        notesPage.verifyBody(FIRST_NOTE, 'Borrow two.\nReturn in May.');

        // --- Step 2: Change it ---
        notesPage.press(FIRST_NOTE, 'Edit');
        notesPage.verifyEditor('Edit note', FIRST_NOTE, 'Borrow two.\nReturn in May.');
        notesPage.fillForm(SECOND_NOTE, 'Return them in June.');
        notesPage.submit();
        notesPage.verifyNotes([SECOND_NOTE]);
        notesPage.verifyBody(SECOND_NOTE, 'Return them in June.');
        notesPage.verifyEditor('New note', '', '');

        // --- Step 3: Delete it ---
        notesPage.delete(SECOND_NOTE);
        notesPage.verifyNoNotes();
    });

    /**
     * Test Description: Pins the second note, edits and reloads it, then unpins it.
     */
    it('Keeps a pinned note first until it is unpinned', TEST_TAG_REGRESSION, () => {
        seedNotes();

        notesPage.open();
        notesPage.verifyNotes([FIRST_NOTE, SECOND_NOTE]);
        notesPage.press(SECOND_NOTE, 'Pin');
        notesPage.verifyNotes([SECOND_NOTE, FIRST_NOTE]);

        notesPage.press(SECOND_NOTE, 'Edit');
        notesPage.fillForm(SECOND_NOTE, 'Cycle further.');
        notesPage.submit();
        notesPage.verifyBody(SECOND_NOTE, 'Cycle further.');
        cy.reload();
        notesPage.verifyNotes([SECOND_NOTE, FIRST_NOTE]);

        notesPage.press(SECOND_NOTE, 'Unpin');
        notesPage.verifyNotes([FIRST_NOTE, SECOND_NOTE]);
    });

    const searches = [
        { what: 'a title in other capitals', text: 'BOOK', titles: [FIRST_NOTE] },
        { what: 'a word of the text', text: 'lake', titles: [SECOND_NOTE] },
        { what: 'something no note has', text: 'mountain', titles: [] },
    ];

    searches.forEach(({ what, text, titles }) => {
        /**
         * Test Description: Searches the notes and verifies which are shown.
         */
        it(`Searches for ${what}`, TEST_TAG_REGRESSION, () => {
            seedNotes();

            notesPage.open();
            notesPage.verifyNotes([FIRST_NOTE, SECOND_NOTE]);
            notesPage.search(text);
            notesPage.verifyNotes(titles);
        });
    });

    /**
     * Test Description: Fails the save of a change and verifies that the editor stays on the note.
     */
    it('Stays in the editor when a change cannot be saved', TEST_TAG_REGRESSION, () => {
        seedNotes();
        failRequest('PATCH', '/api/notes/*', 'Could not save the note');

        notesPage.open();
        notesPage.press(FIRST_NOTE, 'Edit');
        notesPage.fillForm(FIRST_NOTE, 'New text.');
        notesPage.submit();
        notesPage.verifyError('Could not save the note');
        notesPage.verifyEditor('Edit note', FIRST_NOTE, 'New text.');
        notesPage.verifyBody(FIRST_NOTE, 'Borrow two from the library.');
    });

    /**
     * Test Description: Opens a note for editing, then leaves without saving.
     */
    it('Cancels an edit and leaves the note as it was', TEST_TAG_REGRESSION, () => {
        seedNotes();

        notesPage.open();
        notesPage.verifyNoCancel();
        notesPage.press(SECOND_NOTE, 'Edit');
        notesPage.verifyTitleFocused();
        notesPage.fillForm('Something else', 'Not to be kept.');
        notesPage.cancel();

        notesPage.verifyEditor('New note', '', '');
        notesPage.verifyNotes([FIRST_NOTE, SECOND_NOTE]);
        notesPage.verifyBody(SECOND_NOTE, 'Cycle to the lake.');
        notesPage.verifyNoCancel();
    });

    /**
     * Test Description: Changes the text of a note in another window while it is open here, presses Edit again,
     * then saves a new title and verifies that both changes are kept.
     */
    it('Keeps what another window changed in a field left alone', TEST_TAG_REGRESSION, () => {
        seed('notes', { title: FIRST_NOTE, body: 'Borrow two.', pinned: false }).then(({ id }) => {
            notesPage.open();
            notesPage.press(FIRST_NOTE, 'Edit');
            cy.request('PATCH', `/api/notes/${id}`, { body: 'Borrow three.' });
        });
        returnToWindow();
        notesPage.verifyBody(FIRST_NOTE, 'Borrow three.');
        notesPage.press(FIRST_NOTE, 'Edit');

        notesPage.retitle(SECOND_NOTE);
        notesPage.submit();

        notesPage.verifyNotes([SECOND_NOTE]);
        notesPage.verifyBody(SECOND_NOTE, 'Borrow three.');
    });

    /**
     * Test Description: Opens another note while a change is saving and verifies that it stays open.
     */
    it('Keeps the note opened while another was saving', TEST_TAG_REGRESSION, () => {
        seedNotes();
        const release = holdRequest('PATCH', '/api/notes/*');

        notesPage.open();
        notesPage.press(FIRST_NOTE, 'Edit');
        notesPage.fillForm(FIRST_NOTE, 'New text.');
        notesPage.submit();
        notesPage.press(SECOND_NOTE, 'Edit');
        release();

        notesPage.verifyBody(FIRST_NOTE, 'New text.');
        notesPage.verifyEditor('Edit note', SECOND_NOTE, 'Cycle to the lake.');
    });

    /**
     * Test Description: Presses Pin twice while the save is slow and verifies that it is sent once.
     */
    it('Pins once when Pin is pressed twice', TEST_TAG_REGRESSION, () => {
        seedNotes();
        const release = holdRequest('PATCH', '/api/notes/*');

        notesPage.open();
        notesPage.pinTwice(SECOND_NOTE);
        release();

        notesPage.verifyNotes([SECOND_NOTE, FIRST_NOTE]);
        verifyOneRequestHeld();
    });

    /**
     * Test Description: Reorders sticky notes by dragging and keeps the order after reload.
     */
    it('Reorders sticky notes by dragging and keeps the order', TEST_TAG_REGRESSION, () => {
        seed('notes', { title: 'Alpha', body: 'First', pinned: false });
        seed('notes', { title: 'Beta', body: 'Second', pinned: false });
        seed('notes', { title: 'Gamma', body: 'Third', pinned: false });

        notesPage.open();
        notesPage.verifyNotes(['Alpha', 'Beta', 'Gamma']);

        notesPage.dragNote('Alpha', 'Alpha');
        notesPage.verifyNotes(['Alpha', 'Beta', 'Gamma']);

        notesPage.dragNote('Gamma', 'Alpha');
        notesPage.verifyNotes(['Gamma', 'Alpha', 'Beta']);

        cy.reload();
        notesPage.verifyNotes(['Gamma', 'Alpha', 'Beta']);
    });

    /**
     * Test Description: Leaves an unchanged note without asking, and asks before discarding unsaved edits.
     */
    it('Asks before discarding unsaved edits when cancelling or switching notes', TEST_TAG_REGRESSION, () => {
        seedNotes();
        const answers = { discard: false };
        const confirm = cy.stub().callsFake(() => answers.discard);

        cy.on('window:confirm', confirm);
        notesPage.open();

        // --- Step 1: Closing an unchanged note asks nothing ---
        notesPage.press(FIRST_NOTE, 'Edit');
        notesPage.cancel();
        notesPage.verifyEditor('New note', '', '');
        cy.wrap(confirm).should('not.have.been.called');

        // --- Step 2: Dirty title on Cancel — decline keeps editing, accept discards ---
        notesPage.press(FIRST_NOTE, 'Edit');
        notesPage.retitle('Draft title');
        notesPage.cancel();
        cy.wrap(confirm).should('have.been.calledOnceWith', 'Discard what you typed?');
        notesPage.verifyEditor('Edit note', 'Draft title', 'Borrow two from the library.');

        cy.then(() => {
            answers.discard = true;
        });
        notesPage.cancel();
        notesPage.verifyEditor('New note', '', '');

        // --- Step 3: Dirty body when switching notes — decline stays, accept switches ---
        cy.then(() => {
            answers.discard = false;
        });
        notesPage.press(FIRST_NOTE, 'Edit');
        notesPage.rebody('Draft body.');
        notesPage.press(SECOND_NOTE, 'Edit');
        notesPage.verifyEditor('Edit note', FIRST_NOTE, 'Draft body.');

        cy.then(() => {
            answers.discard = true;
        });
        notesPage.press(SECOND_NOTE, 'Edit');
        notesPage.verifyEditor('Edit note', SECOND_NOTE, 'Cycle to the lake.');

        // --- Step 4: Dirty text in a new note asks before opening an existing note ---
        cy.then(() => {
            answers.discard = false;
        });
        notesPage.cancel();
        notesPage.rebody('Unsaved draft.');
        notesPage.press(FIRST_NOTE, 'Edit');
        notesPage.verifyEditor('New note', '', 'Unsaved draft.');
    });

    /**
     * Test Description: Deletes the note being edited in another window while unchanged and verifies the editor closes.
     */
    it('Closes the editor when an unchanged note is deleted elsewhere', TEST_TAG_REGRESSION, () => {
        seed('notes', { title: FIRST_NOTE, body: 'Borrow two.', pinned: false }).then(({ id }) => {
            notesPage.open();
            notesPage.press(FIRST_NOTE, 'Edit');
            cy.request('DELETE', `/api/notes/${id}`);
        });
        returnToWindow();

        notesPage.verifyNoNotes();
        notesPage.verifyEditor('New note', '', '');
        notesPage.verifyNoError();
    });

    /**
     * Test Description: Deletes the note being edited in another window while dirty and keeps the typed text as a new note.
     */
    it('Keeps typed text as a new note when the edited note is deleted elsewhere', TEST_TAG_REGRESSION, () => {
        seed('notes', { title: FIRST_NOTE, body: 'Borrow two.', pinned: false }).then(({ id }) => {
            notesPage.open();
            notesPage.press(FIRST_NOTE, 'Edit');
            notesPage.fillForm('Saved draft', 'Keep this text.');
            cy.request('DELETE', `/api/notes/${id}`);
        });
        returnToWindow();

        notesPage.verifyNoNotes();
        notesPage.verifyEditor('New note', 'Saved draft', 'Keep this text.');
        notesPage.verifyError('This note was deleted. Your text is kept as a new note.');
    });

    /**
     * Test Description: Fails the load of the page and verifies the message.
     */
    it('Says why the notes cannot be loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/notes', 'Could not load the notes');

        notesPage.open();
        notesPage.verifyError('Could not load the notes');
    });
});
