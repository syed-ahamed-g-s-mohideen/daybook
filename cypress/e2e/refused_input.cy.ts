import accountsPage from '@support/pages/accountsPage/accountsPage';
import checklistsPage from '@support/pages/checklistsPage/checklistsPage';
import notesPage from '@support/pages/notesPage/notesPage';
import recurringPage from '@support/pages/recurringPage/recurringPage';
import schedulePage from '@support/pages/schedulePage/schedulePage';
import tasksPage from '@support/pages/tasksPage/tasksPage';
import { seed, seedAccount } from '@support/utils/api';
import { TEST_TAG_REGRESSION } from '@support/utils/tags';

describe('Blank names', () => {
    const BLANK = '   ';
    const TOO_SMALL = 'Too small: expected string to have >=1 characters';

    const forms = [
        {
            what: 'a task',
            list: 'todos',
            send: () => {
                tasksPage.open();
                tasksPage.fillForm({ title: BLANK });
                tasksPage.submit();
            },
            verify: () => tasksPage.verifyError(`title: ${TOO_SMALL}`),
        },
        {
            what: 'an event',
            list: 'events',
            send: () => {
                schedulePage.open();
                schedulePage.fillForm({ title: BLANK });
                schedulePage.submit();
            },
            verify: () => schedulePage.verifyError(`title: ${TOO_SMALL}`),
        },
        {
            what: 'a note',
            list: 'notes',
            send: () => {
                notesPage.open();
                notesPage.fillForm(BLANK, 'Some text.');
                notesPage.submit();
            },
            verify: () => notesPage.verifyError(`title: ${TOO_SMALL}`),
        },
        {
            what: 'a checklist',
            list: 'checklists',
            send: () => {
                checklistsPage.open();
                checklistsPage.submitList(BLANK);
            },
            verify: () => checklistsPage.verifyError(`name: ${TOO_SMALL}`),
        },
        {
            what: 'an account',
            list: 'accounts',
            send: () => {
                accountsPage.open();
                accountsPage.fillForm({ name: BLANK });
                accountsPage.submit();
            },
            verify: () => accountsPage.verifyError(`name: ${TOO_SMALL}`),
        },
    ];

    forms.forEach(({ what, list, send, verify }) => {
        /**
         * Test Description: Sends a name of spaces and verifies the reason and that nothing was saved.
         */
        it(`Refuses ${what} named with spaces`, TEST_TAG_REGRESSION, () => {
            send();
            verify();
            cy.request(`/api/${list}`).its('body').should('have.length', 0);
        });
    });

    /**
     * Test Description: Sends a recurring payment named with spaces and verifies the reason.
     */
    it('Refuses a recurring payment named with spaces', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank');

        recurringPage.open();
        recurringPage.fillForm({ name: BLANK, account: 'Bank', amount: '10' });
        recurringPage.submit();
        recurringPage.verifyError(`name: ${TOO_SMALL}`);
        recurringPage.verifyNoPayments();
    });

    /**
     * Test Description: Sends a checklist item of spaces and verifies the reason and that the list is unchanged.
     */
    it('Refuses a checklist item of spaces', TEST_TAG_REGRESSION, () => {
        seed('checklists', { name: 'Packing', items: [] });

        checklistsPage.open();
        checklistsPage.submitItem('Packing', BLANK);
        checklistsPage.verifyError(`items.0.text: ${TOO_SMALL}`);
        checklistsPage.verifyProgress('Packing', 0, 0);
    });
});
