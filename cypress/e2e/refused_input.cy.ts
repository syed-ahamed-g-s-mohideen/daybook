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
            transactionsPage.open();

            transactionsPage.openModal('tx');
            modalPage.fillTransaction({ amount: '0', customAccountName: 'Checking' });
            modalPage.submit();
            modalPage.verifyError('Enter a valid positive amount.');

            modalPage.clickBackdrop();
            appPage.answerQuestion('yes');
            modalPage.verifyClosed();

            transactionsPage.openModal('tx');
            modalPage.fillTransaction({
                kind: 'transfer',
                amount: '500',
                customAccountName: '   ',
                customAccountIcon: '💳',
                customToAccountName: 'Emergency Fund',
                customToAccountIcon: '🏦',
            });
            modalPage.submit();
            modalPage.verifyError('Enter a custom account name.');

            modalPage.fillTransaction({ customAccountName: 'Primary Bank', customToAccountName: '   ' });
            modalPage.submit();
            modalPage.verifyError('Enter a custom destination account name.');

            modalPage.fillTransaction({
                customToAccountName: 'Emergency Fund',
                category: '__custom__',
                customCategoryName: '   ',
                customCategoryIcon: '🐾',
            });
            modalPage.submit();
            modalPage.verifyError('Enter a custom category name.');
            modalPage.cancel();
            appPage.answerQuestion('yes');
            modalPage.verifyClosed();
        },
    );

    /**
     * Test Description: Rejects blank profile names, invalid recurring bill amounts, and blank custom bill categories.
     */
    it('Rejects blank profile names and invalid recurring bill inputs', TEST_TAG_REGRESSION, () => {
        seedAccount('Primary Bank', 100_000);
        transactionsPage.open();

        settingsPage.openNewProfileModal();
        modalPage.verifyOpen('New Journal Profile');
        modalPage.fillProfile('   ', '💼');
        modalPage.submit();
        modalPage.verifyError('Enter a profile name.');
        modalPage.close();
        appPage.answerQuestion('yes');
        modalPage.verifyClosed();

        recurringPage.openModal('money');
        modalPage.verifyOpen('New Recurring Payment');
        modalPage.fillBill({ title: 'Hosting', amount: 'abc' });
        modalPage.submit();
        modalPage.verifyError('Enter a valid positive amount.');

        modalPage.fillBill({ amount: '299', category: '__custom__', customCategoryName: '   ' });
        modalPage.submit();
        modalPage.verifyError('Enter a custom category name.');
        modalPage.cancel();
        appPage.answerQuestion('yes');
        modalPage.verifyClosed();
    });

    /**
     * Test Description: Keeps task, event, and note modals open with an error when whitespace-only titles are rejected by the server.
     */
    it('Keeps task, event, and note modals open with an error on blank titles', TEST_TAG_REGRESSION, () => {
        tasksPage.open();
        tasksPage.openModal();
        modalPage.fillTask({ title: '   ' });
        modalPage.submit();
        modalPage.verifyOpen('New Task');
        modalPage.verifyError('title');
        modalPage.cancel();
        appPage.answerQuestion('yes');
        modalPage.verifyClosed();

        schedulePage.open();
        schedulePage.openNewEventModal();
        modalPage.fillEvent({ title: '   ' });
        modalPage.submit();
        modalPage.verifyOpen('New Event');
        modalPage.verifyError('title');
        modalPage.cancel();
        appPage.answerQuestion('yes');
        modalPage.verifyClosed();

        notesPage.open();
        notesPage.openNewNoteModal();
        modalPage.fillNote({ title: '   ', body: 'Body text' });
        modalPage.submit();
        modalPage.verifyOpen('Stick New Note');
        modalPage.verifyError('title');
        modalPage.cancel();
        appPage.answerQuestion('yes');
        modalPage.verifyClosed();
    });

    /**
     * Test Description: Sends a checklist and an item named with spaces, and verifies the reason and that nothing was added.
     */
    it('Refuses a checklist and an item of spaces', TEST_TAG_REGRESSION, () => {
        checklistsPage.open();
        checklistsPage.submitList('   ');
        checklistsPage.verifyError('name: Too small');
        checklistsPage.verifyNoLists();

        seed('checklists', { name: 'Packing', items: [] });
        cy.reload();
        checklistsPage.submitItem('Packing', '   ');
        checklistsPage.verifyError('text: Too small');
        checklistsPage.verifyProgress('Packing', 0, 0);
    });
});
