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
     * Test Description: No keeps the note; yes loads sample data.
     */
    it('Asks before Reset replaces everything', TEST_TAG_SMOKE, () => {
        seed('notes', NOTE);
        appPage.visit('/notes');
        notesPage.checkZone('all', { titles: [NOTE.title] });

        appPage.resetData({ answer: 'no' });
        notesPage.checkZone('all', { titles: [NOTE.title] });

        appPage.resetData({ answer: 'yes' });
        const samples = ['Book list', 'Films to watch', 'Podcast list', 'Wifi at home', 'Running goals', 'Desk setup'];
        notesPage.checkZone('all', { titles: samples });
    });

    /**
     * Test Description: No keeps the note; yes deletes everything.
     */
    it('Asks before the workspace is cleared and says when it is done', TEST_TAG_SMOKE, () => {
        seed('notes', NOTE);
        appPage.visit('/notes');

        settingsPage.clearWorkspaceData({ answer: 'no', journal: 'Personal Journal' });
        notesPage.checkZone('all', { titles: [NOTE.title] });

        settingsPage.clearWorkspaceData({ answer: 'yes' });
        appPage.checkPage({ notice: 'Everything was deleted' });
        notesPage.checkZone('all', { titles: [] });
    });

    /**
     * Test Description: A stale empty page cannot overwrite a note with sample data.
     */
    it('Does not load sample data over what another window added', TEST_TAG_REGRESSION, () => {
        appPage.visit('/');
        todayPage.checkToday({ isEmpty: true });
        seed('notes', NOTE);

        todayPage.configureToday({ sample: true });

        appPage.checkPage({ error: 'This workspace already has data' });
        todayPage.checkToday({ isEmpty: false });
        appPage.goTo('notes');
        notesPage.checkZone('all', { titles: [NOTE.title] });
    });

    /**
     * Test Description: A click beside a half-filled dialog does not close it.
     */
    it('Asks before a dialog throws away what was typed', TEST_TAG_REGRESSION, () => {
        appPage.visit('/notes');
        notesPage.addNote({ title: NOTE.title, body: NOTE.body }, { submit: false });

        modalPage.dismiss({ by: 'backdrop', discard: false });
        modalPage.checkNoteForm({ title: NOTE.title, body: NOTE.body });

        modalPage.dismiss({ by: 'cancel', discard: true });
        notesPage.checkZone('all', { titles: [] });

        // nothing was typed, so it closes without a question
        notesPage.addNote({}, { submit: false });
        modalPage.dismiss();
    });

    /**
     * Test Description: A note deleted elsewhere is saved as a new one.
     */
    it('Offers to save an entry as new when another window deleted it', TEST_TAG_REGRESSION, () => {
        seed('notes', NOTE).then(({ id }) => {
            appPage.visit('/notes');
            notesPage.openNote(NOTE.title);
            modalPage.configureNote({ title: 'Edited here' });
            cy.request('DELETE', `/api/notes/${id}`);
        });

        modalPage.submit({ error: 'This entry was deleted in another window. You can save it as a new one.' });
        modalPage.checkNoteForm({ title: 'Edited here', body: NOTE.body });

        modalPage.submit();
        notesPage.checkZone('all', { titles: ['Edited here'] });
        notesPage.checkNote('Edited here', { body: NOTE.body });
    });
});

describe('A second press does nothing', () => {
    /**
     * Test Description: A double save makes one task.
     */
    it('Saves an entry once when the button is pressed twice', TEST_TAG_SMOKE, () => {
        appPage.visit('/tasks');
        const release = holdRequest('POST', '/api/todos');
        tasksPage.addTask({ title: 'Only once' }, { submit: { times: 2, shouldClose: false } });
        release();

        modalPage.checkDialog({ isOpen: false });
        tasksPage.checkTasks({ order: ['Only once'] });
        verifyOneRequestHeld();
    });

    /**
     * Test Description: A double pin stays pinned.
     */
    it('Pins a note once when the pin is pressed twice', TEST_TAG_REGRESSION, () => {
        seed('notes', NOTE).then(({ id }) => {
            appPage.visit('/notes');
            const release = holdRequest('PATCH', `/api/notes/${id}`);
            notesPage.configureNotes({ pin: [NOTE.title], times: 2, isSaved: false });
            release();
        });

        notesPage.checkZone('pinned', { titles: [NOTE.title] });
        verifyOneRequestHeld();
        appPage.checkPage({ error: false });
    });

    /**
     * Test Description: A double delete shows no error.
     */
    it('Deletes a note once when the button is pressed twice', TEST_TAG_REGRESSION, () => {
        seed('notes', NOTE).then(({ id }) => {
            appPage.visit('/notes');
            const release = holdRequest('DELETE', `/api/notes/${id}`);
            notesPage.configureNotes({ remove: [NOTE.title], times: 2, isSaved: false });
            release();
        });

        notesPage.checkZone('all', { titles: [] });
        verifyOneRequestHeld();
        appPage.checkPage({ error: false });
    });

    /**
     * Test Description: A retry does not remake the new accounts.
     */
    it('Does not make new accounts again after a refused transaction', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank', 100_000);
        appPage.visit('/money');
        failOnce('POST', '/api/transactions', 'Not this time');
        transactionsPage.addTransaction(
            { kind: 'transfer', amount: '50', newAccount: { name: 'Wallet' }, newToAccount: { name: 'Jar' } },
            { submit: { error: 'Not this time' } },
        );
        modalPage.checkTransactionForm({ amount: '50', newAccount: { name: 'Wallet' }, newToAccount: { name: 'Jar' } });

        modalPage.configureTransaction({ newAccount: { name: 'Purse' } });
        modalPage.submit();
        accountsPage.checkAccounts({
            count: 3,
            accounts: [
                { name: 'Bank', balance: '₹1,000.00' },
                { name: 'Purse', balance: '-₹50.00' },
                { name: 'Jar', balance: '₹50.00' },
            ],
        });
    });
});
