import accountsPage from '@support/pages/accountsPage/accountsPage';
import appPage from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import notesPage from '@support/pages/notesPage/notesPage';
import settingsPage from '@support/pages/settingsPage/settingsPage';
import tasksPage from '@support/pages/tasksPage/tasksPage';
import todayPage from '@support/pages/todayPage/todayPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';
import { seed, seedAccount } from '@support/utils/api';
import { failOnce, holdRequest, verifyOneRequestHeld } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

const NOTE = { title: 'Keep me', body: 'Written by hand', pinned: false };

describe('Nothing is lost without a question', () => {
    /**
     * Test Description: Declines the question of the Reset button and keeps the note, then accepts it and gets the sample data.
     */
    it('Asks before Reset replaces everything', TEST_TAG_SMOKE, () => {
        seed('notes', NOTE);
        notesPage.open();
        notesPage.verifyZone('all', { titles: [NOTE.title] });

        appPage.clickReset();
        appPage.verifyQuestion('Replace everything in this journal with sample data?');
        appPage.answerQuestion('no');
        appPage.verifyQuestion();
        notesPage.verifyZone('all', { titles: [NOTE.title] });

        appPage.clickReset();
        appPage.answerQuestion('yes');
        notesPage.verifyZone('all', { titles: ['Book list'] });
    });

    /**
     * Test Description: Declines the question of Clear Workspace Data and keeps the note, then accepts it and reads that everything was deleted.
     */
    it('Asks before the workspace is cleared and says when it is done', TEST_TAG_SMOKE, () => {
        seed('notes', NOTE);
        notesPage.open();

        settingsPage.clearWorkspaceData();
        appPage.verifyQuestion('Delete everything in Personal Journal?');
        appPage.answerQuestion('no');
        notesPage.verifyZone('all', { titles: [NOTE.title] });

        settingsPage.clearWorkspaceData();
        appPage.answerQuestion('yes');
        appPage.verifyNotice('Everything was deleted');
        notesPage.verifyZone('all', { titles: [] });
    });

    /**
     * Test Description: Adds a note in another window and confirms that the empty page in this one cannot replace it with sample data.
     */
    it('Does not load sample data over what another window added', TEST_TAG_REGRESSION, () => {
        todayPage.open();
        todayPage.verifyEmptyBanner(true);
        seed('notes', NOTE);

        todayPage.loadSample();

        appPage.verifyError('This workspace already has data');
        todayPage.verifyEmptyBanner(false);
        appPage.goTo('notes');
        notesPage.verifyZone('all', { titles: [NOTE.title] });
    });

    /**
     * Test Description: Clicks beside a half-filled dialog, goes on editing, then discards it, and closes an untouched dialog without a question.
     */
    it('Asks before a dialog throws away what was typed', TEST_TAG_REGRESSION, () => {
        notesPage.open();
        notesPage.openNewNoteModal();
        modalPage.fillNote({ title: NOTE.title, body: NOTE.body });

        modalPage.clickBackdrop();
        appPage.verifyQuestion('Discard what you typed?');
        appPage.answerQuestion('no');
        modalPage.verifyNote(NOTE);

        modalPage.cancel();
        appPage.answerQuestion('yes');
        modalPage.verifyClosed();

        notesPage.openNewNoteModal();
        modalPage.close();
        appPage.verifyQuestion();
        modalPage.verifyClosed();
    });

    /**
     * Test Description: Edits a note that another window deletes meanwhile, keeps the text, and saves it as a new note.
     */
    it('Offers to save an entry as new when another window deleted it', TEST_TAG_REGRESSION, () => {
        seed('notes', NOTE).then(({ id }) => {
            notesPage.open();
            notesPage.editNote(id);
            modalPage.fillNote({ title: 'Edited here' });
            cy.request('DELETE', `/api/notes/${id}`);
        });

        modalPage.submit();
        modalPage.verifyError('This entry was deleted in another window. You can save it as a new one.');

        modalPage.submit();
        modalPage.verifyClosed();
        notesPage.verifyZone('all', { titles: ['Edited here'], text: NOTE.body });
    });
});

describe('A second press does nothing', () => {
    /**
     * Test Description: Double clicks the save button while the first request is held and confirms that one task is saved.
     */
    it('Saves an entry once when the button is pressed twice', TEST_TAG_SMOKE, () => {
        tasksPage.open();
        const release = holdRequest('POST', '/api/todos');
        tasksPage.openModal();
        modalPage.fillTask({ title: 'Only once' });

        modalPage.submitTwice();
        release();

        modalPage.verifyClosed();
        tasksPage.verifyTasks({ count: 1, text: 'Only once' });
        verifyOneRequestHeld();
    });

    /**
     * Test Description: Double clicks the pin of a note while the first request is held and confirms that it stays pinned.
     */
    it('Pins a note once when the pin is pressed twice', TEST_TAG_REGRESSION, () => {
        seed('notes', NOTE).then(({ id }) => {
            notesPage.open();
            const release = holdRequest('PATCH', `/api/notes/${id}`);
            notesPage.togglePinTwice(id);
            release();
        });

        notesPage.verifyZone('pinned', { titles: [NOTE.title] });
        verifyOneRequestHeld();
        appPage.verifyError();
    });

    /**
     * Test Description: Double clicks the delete button of a note while the first request is held and confirms that no error shows.
     */
    it('Deletes a note once when the button is pressed twice', TEST_TAG_REGRESSION, () => {
        seed('notes', NOTE).then(({ id }) => {
            notesPage.open();
            const release = holdRequest('DELETE', `/api/notes/${id}`);
            notesPage.deleteNoteTwice(id);
            release();
        });

        notesPage.verifyZone('all', { titles: [] });
        verifyOneRequestHeld();
        appPage.verifyError();
    });

    /**
     * Test Description: Refuses a transfer after both of its new accounts were made and confirms that the next try does not make them again, also when one gets another name.
     */
    it('Does not make new accounts again after a refused transaction', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000);
        transactionsPage.open();
        failOnce('POST', '/api/transactions', 'Not this time');
        transactionsPage.openModal('tx');
        modalPage.fillTransaction({
            kind: 'transfer',
            amount: '50',
            account: '__custom_acc__',
            customAccountName: 'Wallet',
            toAccount: '__custom_acc__',
            customToAccountName: 'Jar',
        });
        modalPage.submit();
        modalPage.verifyError('Not this time');

        modalPage.fillTransaction({ customAccountName: 'Purse' });
        modalPage.submit();
        modalPage.verifyClosed();
        accountsPage.verifyAccounts({ count: 3, text: ['Bank', 'Purse', 'Jar'] });
    });
});
