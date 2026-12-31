import modalPage from '@support/pages/modalPage/modalPage';
import notesPage from '@support/pages/notesPage/notesPage';
import recurringPage from '@support/pages/recurringPage/recurringPage';
import schedulePage from '@support/pages/schedulePage/schedulePage';
import settingsPage from '@support/pages/settingsPage/settingsPage';
import tasksPage from '@support/pages/tasksPage/tasksPage';
import transactionsPage from '@support/pages/transactionsPage/transactionsPage';
import { seedAccount } from '@support/utils/api';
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

            transactionsPage.openNewTxModal();
            transactionsPage.fillForm({ amount: '0', customAccountName: 'Checking' });
            transactionsPage.submit();
            modalPage.verifyError('Enter a valid positive amount.');

            modalPage.clickBackdrop();
            modalPage.verifyClosed();

            transactionsPage.openNewTxModal();
            transactionsPage.fillForm({
                kind: 'transfer',
                amount: '500',
                customAccountName: '   ',
                customAccountIcon: '💳',
                customToAccountName: 'Emergency Fund',
                customToAccountIcon: '🏦',
            });
            transactionsPage.submit();
            modalPage.verifyError('Enter a custom account name.');

            transactionsPage.fillForm({ customAccountName: 'Primary Bank', customToAccountName: '   ' });
            transactionsPage.submit();
            modalPage.verifyError('Enter a custom destination account name.');

            transactionsPage.fillForm({
                customToAccountName: 'Emergency Fund',
                category: '__custom__',
                customCategoryName: '   ',
                customCategoryIcon: '🐾',
            });
            transactionsPage.submit();
            modalPage.verifyError('Enter a custom category name.');
            modalPage.cancel();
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
        modalPage.verifyClosed();

        recurringPage.openModalFromMoney();
        modalPage.verifyOpen('New Recurring Payment');
        recurringPage.fillForm({ title: 'Hosting', amount: 'abc' });
        recurringPage.submit();
        modalPage.verifyError('Enter a valid positive amount.');

        recurringPage.fillForm({ amount: '299', category: '__custom__', customCategoryName: '   ' });
        recurringPage.submit();
        modalPage.verifyError('Enter a custom category name.');
        modalPage.cancel();
        modalPage.verifyClosed();
    });

    /**
     * Test Description: Keeps task, event, and note modals open with an error when whitespace-only titles are rejected by the server.
     */
    it('Keeps task, event, and note modals open with an error on blank titles', TEST_TAG_REGRESSION, () => {
        tasksPage.open();
        tasksPage.openModal();
        tasksPage.fillForm({ title: '   ' });
        tasksPage.submit();
        modalPage.verifyOpen('New Task');
        modalPage.verifyError('title');
        modalPage.cancel();
        modalPage.verifyClosed();

        schedulePage.open();
        schedulePage.openNewEventModal();
        schedulePage.fillEventForm({ title: '   ' });
        schedulePage.submitEvent();
        modalPage.verifyOpen('New Event');
        modalPage.verifyError('title');
        modalPage.cancel();
        modalPage.verifyClosed();

        notesPage.open();
        notesPage.openNewNoteModal();
        notesPage.fillNoteForm({ title: '   ', body: 'Body text' });
        notesPage.submitNote();
        modalPage.verifyOpen('Stick New Note');
        modalPage.verifyError('title');
        modalPage.cancel();
        modalPage.verifyClosed();
    });
});
