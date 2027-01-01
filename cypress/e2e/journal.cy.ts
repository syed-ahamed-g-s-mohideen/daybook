import appPage from '@support/pages/appPage/appPage';
import journalPage from '@support/pages/journalPage/journalPage';
import settingsPage from '@support/pages/settingsPage/settingsPage';
import { NEXT_DAY, NOW, TODAY } from '@support/utils/dates';
import { failRequest, holdFirst, holdRequest, returnToWindow } from '@support/utils/network';
import { loadSample } from '@support/utils/api';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';
import { SAMPLE } from '../../tests/sample';

const YESTERDAY = '2026-01-14';
const SAVES = '/api/journal/*';

/**
 * Opens the journal and waits for the writing lines.
 */
const openJournal = () => {
    appPage.visit('/journal');
    journalPage.checkJournal({ date: '15 Jan 2026' });
    appPage.checkPage({ part: 'ready' });
};

/**
 * Checks the entries that the server holds, oldest first.
 * @param expected - The entries.
 */
const checkSaved = (expected: object[]) => {
    cy.request<{ date: string }[]>('/api/journal').should(({ body }) => {
        expect([...body].sort((a, b) => a.date.localeCompare(b.date))).to.deep.equal(expected);
    });
};

/**
 * Watches the saves, so that a test can wait for each.
 */
const watchSaves = () => {
    cy.intercept('PUT', SAVES).as('save');
};

describe('Chapter 06: Journal', () => {
    it('Saves the words and the mood as they are written', TEST_TAG_SMOKE, () => {
        openJournal();
        appPage.checkChapter('journal', 'Journal');
        journalPage.checkJournal({
            weekday: 'Thursday',
            text: '',
            status: '',
            mood: 'none',
            listed: [],
            canGoForward: false,
        });
        appPage.checkPage({ shown: ['Nothing from earlier days yet.'] });

        journalPage.configureJournal({ mood: 'good', text: 'A calm day.\nRead outside.' });
        journalPage.checkJournal({ status: 'Saved' });
        cy.reload();

        journalPage.checkJournal({ text: 'A calm day.\nRead outside.', mood: 'good' });
        checkSaved([{ date: TODAY, text: 'A calm day.\nRead outside.', mood: 'good' }]);
    });

    it('Walks through the days with the arrows and comes back to today', TEST_TAG_REGRESSION, () => {
        loadSample();
        openJournal();

        journalPage.configureJournal({ days: -1 });
        journalPage.checkJournal({ date: '14 Jan 2026', weekday: 'Wednesday', ...SAMPLE.entry, canGoForward: true });
        journalPage.configureJournal({ days: -4 });
        journalPage.checkJournal({ date: '10 Jan 2026', text: '', mood: 'none' });
        journalPage.configureJournal({ days: 1 });
        journalPage.checkJournal({ date: '11 Jan 2026', canGoForward: true });
        journalPage.configureJournal({ today: true });
        journalPage.checkJournal({ date: '15 Jan 2026', text: '', canGoForward: false });
    });

    /**
     * Test Description: Words typed just before another day or chapter is opened stay with their day.
     */
    it('Loses no words when the day or the chapter changes at once', TEST_TAG_REGRESSION, () => {
        watchSaves();
        openJournal();

        journalPage.configureJournal({ text: 'Words of today' });
        journalPage.configureJournal({ days: -1, text: 'Words of yesterday' });
        journalPage.configureJournal({ today: true });
        journalPage.checkJournal({
            text: 'Words of today',
            entry: { date: YESTERDAY, text: 'Words of yesterday' },
        });
        appPage.goTo('notes');
        appPage.goTo('journal');

        journalPage.checkJournal({ text: 'Words of today' });
        cy.wait(['@save', '@save']);
        checkSaved([
            { date: YESTERDAY, text: 'Words of yesterday' },
            { date: TODAY, text: 'Words of today' },
        ]);
    });

    /**
     * Test Description: A save that is still on its way goes to the journal it was written in.
     */
    it('Keeps each journal to its own words', TEST_TAG_REGRESSION, () => {
        const release = holdRequest('PUT', SAVES);
        openJournal();

        journalPage.configureJournal({ text: 'Only in the first', leave: true });
        cy.get('@held.all').should('have.length', 1);
        journalPage.configureJournal({ text: 'Only in the first journal' }); // sent after the switch
        settingsPage.addProfile({ name: `Side ${Date.now()}` });
        release();

        appPage.goTo('journal');
        journalPage.checkJournal({ text: '' });
        settingsPage.configureSettings({ profile: 'Personal Journal' });
        appPage.goTo('journal');
        journalPage.checkJournal({ text: 'Only in the first journal' });
        cy.wait(['@held', '@held']);
        checkSaved([{ date: TODAY, text: 'Only in the first journal' }]);
    });

    /**
     * Test Description: A failed save stays on show on every day until a retry works.
     */
    it('Says when an entry is not saved and saves it on another try', TEST_TAG_REGRESSION, () => {
        failRequest('PUT', SAVES, 'The disk is full').as('refused');
        openJournal();

        journalPage.configureJournal({ text: 'Keep these words', leave: true });
        journalPage.checkJournal({ status: 'Not saved', failed: '15 Jan 2026 is not saved. The disk is full' });
        journalPage.configureJournal({ days: -1 });
        journalPage.checkJournal({ status: '', failed: '15 Jan 2026 is not saved' });
        cy.intercept('PUT', SAVES, (request) => request.continue());
        journalPage.configureJournal({ retry: true });
        journalPage.checkJournal({ failed: false });
        journalPage.configureJournal({ today: true });

        journalPage.checkJournal({ status: 'Saved', failed: false });
        checkSaved([{ date: TODAY, text: 'Keep these words' }]);
    });

    /**
     * Test Description: Words typed during a save are sent after it.
     */
    it('Sends what was typed while a save was on its way', TEST_TAG_REGRESSION, () => {
        const release = holdRequest('PUT', SAVES);
        openJournal();

        journalPage.configureJournal({ text: 'First half' });
        cy.get('@held.all').should('have.length', 1);
        cy.get('[data-test="day-text"]').type(', second half');
        journalPage.configureJournal({ leave: true });
        journalPage.checkJournal({ status: 'Saving…' });
        release();

        journalPage.checkJournal({ status: 'Saved', text: 'First half, second half' });
        checkSaved([{ date: TODAY, text: 'First half, second half' }]);
    });

    /**
     * Test Description: An answer asked for before a save does not bring the old words back.
     */
    it('Does not let a slow load undo a save', TEST_TAG_REGRESSION, () => {
        loadSample(); // a save into an empty journal loads again, which would drop the slow answer
        openJournal();
        const release = holdFirst('GET', '/api/journal', { statusCode: 200, body: [] });
        returnToWindow();

        journalPage.configureJournal({ text: 'Newer than the load' });
        journalPage.checkJournal({ status: 'Saved' });
        release();

        journalPage.checkJournal({ text: 'Newer than the load' });
    });

    it('Removes a day that is emptied of words and mood', TEST_TAG_REGRESSION, () => {
        watchSaves();
        openJournal();
        journalPage.configureJournal({ mood: 'low', text: 'Second thoughts' });
        journalPage.checkJournal({ status: 'Saved' });

        journalPage.configureJournal({ mood: 'low', text: '' });

        journalPage.checkJournal({ status: 'Saved', mood: 'none' });
        checkSaved([]);
    });

    /**
     * Test Description: A day picked on a later page opens on the writing page with the focus on its heading.
     */
    it('Opens an earlier day from the list of a later page', TEST_TAG_REGRESSION, () => {
        loadSample();
        openJournal();
        journalPage.checkJournal({
            listed: ['2026-01-14', '2026-01-13', '2026-01-12', '2026-01-11'],
            entry: { date: YESTERDAY, ...SAMPLE.entry },
        });
        appPage.turnBook({ spreads: 1 });
        appPage.checkBook({ leftTabs: ['today', 'dashboard', 'schedule', 'notes', 'money', 'journal'] });

        journalPage.configureJournal({ open: '2026-01-07' });

        appPage.checkBook({ leftTabs: ['today', 'dashboard', 'schedule', 'notes', 'money'] });
        journalPage.checkJournal({ weekday: 'Wednesday', canGoForward: true, isHeadingFocused: true });
    });

    /**
     * Test Description: The notebook lists every earlier day under the writing lines.
     */
    it('Opens an earlier day on a tablet', TEST_TAG_REGRESSION, () => {
        cy.viewport(768, 1024);
        loadSample();
        openJournal();

        // The tablet writes three earlier days under today, and the rest on the next page.
        appPage.turnBook({ spreads: 1 });
        journalPage.configureJournal({ open: '2026-01-07' });

        journalPage.checkJournal({ weekday: 'Wednesday', isHeadingFocused: true });
    });

    /**
     * Test Description: Words on their way when everything is deleted do not come back.
     */
    it('Does not bring words back after everything is deleted', TEST_TAG_REGRESSION, () => {
        loadSample();
        openJournal();
        const release = holdRequest('PUT', SAVES);

        journalPage.configureJournal({ text: 'Typed a moment before' });
        settingsPage.clearWorkspaceData({ answer: 'yes' });
        cy.get('@held.all').should('have.length', 1);
        release();

        journalPage.checkJournal({ text: '', listed: [] });
        checkSaved([]);
    });

    /**
     * Test Description: Words typed while the data is being deleted are shown if the server takes them.
     */
    it('Shows what the server takes while everything is being deleted', TEST_TAG_REGRESSION, () => {
        loadSample();
        openJournal();
        const releaseDelete = holdFirst('DELETE', '/api/data');
        const releaseSave = holdRequest('PUT', SAVES);

        settingsPage.clearWorkspaceData({ answer: 'yes' });
        journalPage.configureJournal({ text: 'Written meanwhile', leave: true });
        cy.get('@held.all').should('have.length', 1);
        releaseDelete();
        journalPage.checkJournal({ listed: [] }); // the delete is done before the words arrive
        releaseSave();

        cy.wait('@held');
        journalPage.checkJournal({ text: 'Written meanwhile', listed: [] });
        checkSaved([{ date: TODAY, text: 'Written meanwhile' }]);
    });

    /**
     * Test Description: The day being written on stays past midnight, until it is left.
     */
    it('Stays on its day while it is written past midnight', TEST_TAG_REGRESSION, () => {
        watchSaves();
        openJournal();
        journalPage.configureJournal({ text: 'Late' });

        cy.clock().invoke('setSystemTime', NEXT_DAY);
        returnToWindow();
        journalPage.checkJournal({ date: '15 Jan 2026', text: 'Late', canGoForward: true });
        journalPage.configureJournal({ leave: true });
        journalPage.configureJournal({ today: true });

        journalPage.checkJournal({ date: '16 Jan 2026', text: '' });
        cy.wait('@save');
        checkSaved([{ date: TODAY, text: 'Late' }]);
    });

    /**
     * Test Description: Closing asks first while words are on their way; hiding the page sends them.
     */
    it('Asks before closing on unsaved words and sends them when hidden', TEST_TAG_REGRESSION, () => {
        /**
         * Announces that the page is about to close.
         * @param isAsked - Whether the page should ask to stay.
         */
        const checkClosing = (isAsked: boolean) => {
            cy.window().then((win) => {
                const event = new win.Event('beforeunload', { cancelable: true });
                win.dispatchEvent(event);
                expect(event.defaultPrevented).to.equal(isAsked);
            });
        };
        cy.clock().invoke('restore');
        cy.clock(NOW, ['Date', 'setTimeout', 'clearTimeout']); // the pause after typing never ends by itself
        watchSaves();
        openJournal();

        journalPage.configureJournal({ text: 'Not sent yet' });
        checkClosing(true);
        cy.wait('@save');
        journalPage.checkJournal({ status: 'Saved' });
        checkClosing(false);

        cy.get('[data-test="day-text"]').type(' again');
        cy.document().trigger('visibilitychange');
        cy.wait('@save');

        cy.get('[data-test="day-text"]').type(' and again');
        cy.window().trigger('pagehide');
        cy.wait('@save');
        checkSaved([{ date: TODAY, text: 'Not sent yet again and again' }]);
    });

    it('Takes no words before the journal has loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/journal', 'The journal is shut').as('shut');
        appPage.visit('/journal');
        appPage.checkPage({ error: 'The journal is shut', part: 'failed' });
        cy.get('[data-test="day-text"]').should('not.exist');

        cy.intercept('GET', '/api/journal', (request) => request.continue());
        appPage.retry({ of: 'part' });

        journalPage.checkJournal({ text: '' });
    });
});
