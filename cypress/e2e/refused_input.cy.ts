import appPage from '@support/pages/appPage/appPage';
import checklistsPage from '@support/pages/checklistsPage/checklistsPage';
import modalPage from '@support/pages/modalPage/modalPage';
import notesPage from '@support/pages/notesPage/notesPage';
import recurringPage from '@support/pages/recurringPage/recurringPage';
import schedulePage from '@support/pages/schedulePage/schedulePage';
import settingsPage from '@support/pages/settingsPage/settingsPage';
import tasksPage from '@support/pages/tasksPage/tasksPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';
import { seed, seedAccount } from '@support/utils/api';
import { TEST_TAG_REGRESSION } from '@support/utils/tags';

describe('Refused Input & Modal Validation', () => {
    /**
     * Test Description: Rejects invalid amounts and blank custom account, destination, and category names, and dismisses modal on backdrop click.
     */
    it(
        'Rejects invalid transaction amounts and blank custom fields and dismisses on backdrop',
        TEST_TAG_REGRESSION,
        () => {
            appPage.visit('/money');

            transactionsPage.addTransaction(
                { amount: '0', newAccount: { name: 'Checking' } },
                { submit: { error: 'Enter a valid positive amount.' } },
            );
            modalPage.checkTransactionForm({ amount: '0', newAccount: { name: 'Checking' } });

            modalPage.dismiss({ by: 'backdrop', discard: true });

            transactionsPage.addTransaction(
                {
                    kind: 'transfer',
                    amount: '500',
                    newAccount: { name: '   ', icon: '💳' },
                    newToAccount: { name: 'Emergency Fund', icon: '🏦' },
                },
                { submit: { error: 'Enter a custom account name.' } },
            );

            modalPage.configureTransaction({ newAccount: { name: 'Primary Bank' }, newToAccount: { name: '   ' } });
            modalPage.submit({ error: 'Enter a custom destination account name.' });

            modalPage.configureTransaction({
                newToAccount: { name: 'Emergency Fund' },
                newCategory: { name: '   ', icon: '🐾' },
            });
            modalPage.submit({ error: 'Enter a custom category name.' });
            modalPage.dismiss({ by: 'cancel', discard: true });
            transactionsPage.checkLedger({ count: 0 });
        },
    );

    /**
     * Test Description: Rejects blank profile names, invalid recurring bill amounts, and blank custom bill categories.
     */
    it('Rejects blank profile names and invalid recurring bill inputs', TEST_TAG_REGRESSION, () => {
        seedAccount('Primary Bank', 100_000);
        appPage.visit('/money');

        settingsPage.addProfile({}, { submit: false });
        modalPage.checkDialog({ heading: 'New Journal Profile' });
        modalPage.configureProfile({ name: '   ', icon: '💼' });
        modalPage.submit({ error: 'Enter a profile name.' });
        modalPage.dismiss({ discard: true });
        modalPage.checkDialog({ isOpen: false });
        settingsPage.checkProfile({ label: 'Personal Journal' });

        recurringPage.addBill(
            { title: 'Hosting', amount: 'abc' },
            { from: 'money', submit: { heading: 'New Recurring Payment', error: 'Enter a valid positive amount.' } },
        );

        modalPage.configureBill({ amount: '299', newCategory: { name: '   ' } });
        modalPage.submit({ error: 'Enter a custom category name.' });
        modalPage.dismiss({ by: 'cancel', discard: true });
        appPage.visit('/money/recurring');
        recurringPage.checkNothingListed();
    });

    /**
     * Test Description: Keeps task, event, and note modals open with an error when whitespace-only titles are rejected by the server.
     */
    it('Keeps task, event, and note modals open with an error on blank titles', TEST_TAG_REGRESSION, () => {
        appPage.visit('/tasks');
        tasksPage.addTask({ title: '   ' }, { submit: { heading: 'New Task', error: 'title' } });
        modalPage.checkTaskForm({ title: '   ' });
        modalPage.dismiss({ by: 'cancel', discard: true });
        tasksPage.checkTasks({ count: 0 });

        appPage.visit('/schedule');
        schedulePage.addEvent({ title: '   ' }, { submit: { heading: 'New Event', error: 'title' } });
        modalPage.checkEventForm({ title: '   ' });
        modalPage.dismiss({ by: 'cancel', discard: true });
        schedulePage.checkAgenda({ count: 0 });

        appPage.visit('/notes');
        notesPage.addNote(
            { title: '   ', body: 'Body text' },
            { submit: { heading: 'Stick New Note', error: 'title' } },
        );
        modalPage.checkNoteForm({ title: '   ', body: 'Body text' });
        modalPage.dismiss({ by: 'cancel', discard: true });
        notesPage.checkZone('all', { titles: [] });
    });

    /**
     * Test Description: Sends a checklist and an item named with spaces, and verifies the reason and that nothing was added.
     */
    it('Refuses a checklist and an item of spaces', TEST_TAG_REGRESSION, () => {
        appPage.visit('/checklists');
        checklistsPage.addList('   ', [], { isSaved: false });
        checklistsPage.checkLists({ error: 'name: Too small', names: [], typedName: '   ' });

        seed('checklists', { name: 'Packing', items: [] });
        cy.reload();
        checklistsPage.configureList('Packing', { add: ['   '], isSaved: false });
        checklistsPage.checkLists({ error: 'text: Too small' });
        checklistsPage.checkList('Packing', { items: [], typedItem: '   ' });
    });
});
