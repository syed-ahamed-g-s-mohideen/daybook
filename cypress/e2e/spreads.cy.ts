import appPage, { type ChapterName } from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import checklistsPage from '@support/pages/checklistsPage/checklistsPage';
import journalPage from '@support/pages/journalPage/journalPage';
import recurringPage from '@support/pages/recurringPage/recurringPage';
import todayPage from '@support/pages/todayPage/todayPage';
import { loadSample, seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { refuseWebGl } from '@support/utils/graphics';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

const TREND = 'Monthly Trend';
const SPREADS = 29; // open pairs of pages in the sample book on its test date
const CHAPTERS: ChapterName[] = ['today', 'dashboard', 'schedule', 'notes', 'money', 'journal'];
/**
 * Writes the page numbers of one spread.
 * @param spread - Which spread, from 1.
 * @returns The numbers, as the foot of the book shows them.
 */
const numbers = (spread: number) => `p. ${spread * 2 - 1}-${spread * 2} of ${SPREADS * 2}`;

describe('The book by spreads', () => {
    beforeEach(() => {
        appPage.visit('/');
        todayPage.configureToday({ sample: true });
        appPage.checkBook({ pages: numbers(1) });
    });

    /**
     * Test Description: Turns corner by corner through every spread of the sample book, up to the back cover.
     */
    it('Numbers every spread up to the back cover', TEST_TAG_SMOKE, () => {
        Cypress._.times(SPREADS - 1, (turned) => {
            appPage.turnBook({ spreads: 1 });
            appPage.checkBook({ pages: numbers(turned + 2) });
        });

        appPage.turnBook({ peel: 'next' });
        appPage.checkBook({ cover: { back: true } });
    });

    /**
     * Test Description: Turns the pages in a browser that cannot draw the sheet, without showing it.
     */
    it('Turns pages where WebGL is not to be had', TEST_TAG_REGRESSION, () => {
        // The renderer is made ready while the book rests, so WebGL is gone from the moment the page loads.
        refuseWebGl();
        appPage.visit();
        // A corner held half over: the page is printed meanwhile, and there is nothing to draw it with.
        const held = { eventConstructor: 'PointerEvent', button: 0, pointerId: 1, clientY: 400 };
        cy.get('[data-test="peel-next"]').trigger('pointerdown', { ...held, clientX: 1200, force: true });
        cy.window().trigger('pointermove', { ...held, clientX: 900 });
        cy.get('@getContext').should('have.been.calledWith', 'webgl2');
        cy.window().trigger('pointermove', { ...held, clientX: 1200 });
        cy.window().trigger('pointerup', { ...held, clientX: 1200 });
        cy.get('.is-turning').should('not.exist');
        appPage.checkBook({ pages: numbers(1) });

        appPage.turnBook({ spreads: 1 });
        appPage.checkBook({ pages: numbers(2) });
        appPage.turnBook({ spreads: -1 });
        appPage.checkBook({ pages: numbers(1) });
    });

    /**
     * Test Description: Rules off a long list only while it goes on, and leaves the right page blank.
     */
    it('Rules off a list until its last page and leaves the odd page blank', TEST_TAG_REGRESSION, () => {
        appPage.visit('/schedule');
        appPage.checkBook({ pages: numbers(12), goesOn: true });
        appPage.turnBook({ spreads: 3 });
        appPage.checkChapter('schedule', 'Schedule');
        appPage.checkBook({ pages: numbers(15), goesOn: false });

        appPage.visit('/checklists');
        appPage.checkBook({ pages: numbers(6), goesOn: true });
        appPage.turnBook({ spreads: 3 });
        appPage.checkBook({ pages: numbers(9), goesOn: false });

        appPage.visit('/tasks');
        appPage.checkBook({ pages: numbers(3) });
        appPage.turnBook({ spreads: 2 });
        appPage.checkBook({ pages: numbers(5), blankPage: true });
        appPage.turnBook({ spreads: -1 });
        appPage.checkBook({ pages: numbers(4), blankPage: false });
    });

    /**
     * Test Description: Keeps each tab with the first page of its chapter, and opens that page from the tab.
     */
    it('Keeps each tab with the first page of its chapter', TEST_TAG_REGRESSION, () => {
        appPage.checkBook({ leftTabs: [], rightTabs: CHAPTERS, joinedTabs: ['today'] });
        appPage.turnBook({ spreads: 1 });
        appPage.checkBook({ leftTabs: ['today'], rightTabs: CHAPTERS.slice(1), joinedTabs: ['today'] });
        appPage.turnBook({ spreads: 1 });
        appPage.checkChapter('today', 'Today');
        appPage.checkBook({ joinedTabs: [] });

        appPage.goTo('notes');
        appPage.checkChapter('notes', 'Notes');
        appPage.checkBook({ pages: numbers(16), joinedTabs: ['notes'] });
    });
});

describe('Long lists beside the sample book', () => {
    /**
     * Test Description: Runs a long list of income over the leaf, on the pages after the first.
     */
    it('Writes a long list of income on the next spread', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank').then(({ id: accountId }) => {
            const monthly = { kind: 'income', category: 'salary', amount: 50_000, every: 'monthly', accountId };
            Cypress._.times(10, (index) =>
                seed('recurring', { ...monthly, name: `Stipend ${index + 1}`, start: '2026-01-20' }),
            );
        });

        const stipend = { schedule: 'Monthly from 2026-01-20', amount: '₹500.00', canStop: false };

        appPage.visit('/money/recurring');
        recurringPage.checkListed('income', 'Stipend 1', stipend); // the book grows as it loads
        appPage.turnBook({ spreads: 1 });

        recurringPage.checkListed('income', 'Stipend 10', stipend);
    });

    /**
     * Test Description: The notebook writes the checklists in one column, in the order they were made.
     */
    it('Writes the checklists of the notebook in the order they were made', TEST_TAG_REGRESSION, () => {
        cy.viewport(390, 844);
        ['Alpha', 'Beta', 'Gamma'].forEach((name) => seed('checklists', { name, items: [] }));

        appPage.visit('/checklists');

        checklistsPage.checkLists({ names: ['Alpha', 'Beta', 'Gamma'] });
    });

    /**
     * Test Description: A page of Money turned to on the notebook has its own address.
     */
    it('Gives the pages of Money their addresses on the notebook', TEST_TAG_REGRESSION, () => {
        cy.viewport(768, 1024);
        appPage.visit('/money');

        appPage.turnBook({ section: 'month' });
        cy.location('hash').should('eq', '#/money/month');

        // The chapter's tab has gone to the back with its first page; the named part brings the page back.
        appPage.checkPad({ bottomTabs: ['journal'] });
        appPage.turnBook({ section: 'ledger' });
        cy.location('hash').should('eq', '#/money');
        appPage.checkPad({ openTab: 'money', bottomTabs: ['money', 'journal'] });
    });

    for (const { name, width, height } of [
        { name: 'a phone', width: 390, height: 844 },
        { name: 'a tablet', width: 768, height: 1024 },
    ]) {
        /**
         * Test Description: The notebook turns page by page through a section, whose tab goes over with its first page.
         */
        it(`Turns through the pages of a section on ${name}`, TEST_TAG_REGRESSION, () => {
            const tabs: ChapterName[] = ['schedule', 'notes', 'money', 'journal'];
            const first = { openTab: 'schedule' as const, bottomTabs: tabs };
            const turned = { bottomTabs: tabs.slice(1) };

            cy.viewport(width, height);
            cy.request('DELETE', '/api/data');
            Cypress._.range(8, 24).forEach((hour) => {
                const time = `${String(hour).padStart(2, '0')}:00`;

                seed('events', { title: `Event ${hour}`, start: TODAY, time, repeat: 'none' });
            });
            appPage.visit('/schedule');
            appPage.checkPage({ part: 'ready' });
            appPage.checkPad({ ...first, heading: 'Routines & Highlights', edges: 3 });

            appPage.turnBook({ spreads: 1 });
            appPage.checkPad({ ...turned, heading: 'Upcoming 30 Days' });
            appPage.turnBook({ spreads: 1 });
            appPage.checkPad({ ...turned, heading: 'Schedule, continued' });

            appPage.goTo('notes', 'pad');
            appPage.checkPad({ bottomTabs: ['notes', 'money', 'journal'], heading: 'Pinned Notes' });

            // Back through the rolled page.
            appPage.turnBook({ spreads: -1 });
            appPage.checkPad({ ...turned, heading: 'Schedule, continued' });
        });
    }

    /**
     * Test Description: The back of the notebook turns its own pages and leaves the front where it was.
     */
    it('Turns the pages on the back of the notebook by themselves', TEST_TAG_REGRESSION, () => {
        const [month, recurring] = [{ section: 'month' }, { section: 'recurring' }];

        cy.viewport(390, 844);
        appPage.visit('/money/month');
        appPage.turnBook({ flip: 'right' });
        appPage.checkBook({ padBack: 'Money' });

        appPage.turnBook(month);
        appPage.checkPad({ heading: 'Due in January' });
        appPage.turnBook(recurring);
        appPage.checkPad({ heading: 'Recurring' });
        appPage.turnBook({ flip: 'right' });
        cy.location('hash').should('eq', '#/money/month');
        appPage.checkPad({ heading: 'Due in January' });

        // "Open on Front" takes the page of the back to the front.
        appPage.turnBook({ flip: 'right' }, month, recurring, { bringFront: true });
        cy.location('hash').should('eq', '#/money/recurring');
        appPage.checkPad({ heading: 'Recurring' });
    });

    /**
     * Test Description: On the back a day is picked on the page itself, and another list is paged by its arrows.
     */
    it('Writes a day and pages the notes on the back of the notebook', TEST_TAG_REGRESSION, () => {
        cy.viewport(390, 844);
        loadSample();
        appPage.visit('/journal');
        // The back holds the journal once its first page has been turned.
        appPage.turnBook({ spreads: 1 }, { flip: 'right' });
        appPage.checkBook({ padBack: 'Journal' });

        // The earlier days stand on the page after the one written on.
        cy.get('[data-test="pad-back-next"]').click();
        journalPage.configureJournal({ open: '2026-01-13' });
        journalPage.checkJournal({ weekday: 'Tuesday' });

        appPage.goTo('notes', 'pad');
        appPage.checkPad({ heading: 'Pinned Notes' });
        cy.get('[data-test="pad-back-next"]').click();
        appPage.checkPad({ heading: 'Notes, continued' });
        cy.get('[data-test="pad-back-prev"]').click();
        appPage.checkPad({ heading: 'Pinned Notes' });
    });

    it('Stays on the back of the notebook when a tab there is pressed', TEST_TAG_REGRESSION, () => {
        cy.viewport(390, 844);
        appPage.visit('/journal');
        appPage.turnBook({ spreads: 1 });
        cy.get('[data-test="pad-flip-icon"]').click();
        appPage.checkBook({ padBack: 'Journal' });

        cy.get('[data-test="pad-tab-journal"]').click();

        appPage.checkBook({ padBack: 'Journal' });
        // The corners of the back go to other chapters; the arrows of its banner go through this one.
        cy.get('[data-test="pad-back-pages"]').should('contain.text', '1 of 2');
        cy.get('[data-test="pad-back-next"]').click();
        cy.get('[data-test="pad-back-pages"]').should('contain.text', '2 of 2');
        cy.get('[data-test="pad-back-prev"]').click();
        cy.get('[data-test="pad-back-pages"]').should('contain.text', '1 of 2');
        cy.get('[data-test="pad-flip-icon"]').should('contain.text', 'To front').click();
        cy.get('[data-test="pad-back-banner"]').should('not.exist');
    });

    it('Changes an account on the page of the notebook it was picked from', TEST_TAG_REGRESSION, () => {
        seedAccount('Petty cash', 25_000);
        cy.viewport(390, 844);
        appPage.visit('/money/accounts');
        appPage.turnBook({ spreads: 1 });

        cy.get('#pad-live [aria-label="Edit Petty cash"]').click();

        cy.get('#pad-live [data-test="account-form"] [data-test="cancel"]').click();
        cy.get('#pad-live [data-test="account-row"]').should('contain.text', 'Petty cash');
    });

    /**
     * Test Description: A corner pressed while a long jump riffles does not strand the notebook part way.
     */
    it('Finishes a long jump of the notebook when a corner is pressed on the way', TEST_TAG_REGRESSION, () => {
        cy.viewport(390, 844);
        loadSample();
        appPage.visit();
        appPage.turnBook({ open: 'front' });

        cy.get('[data-test="pad-tab-journal"]').click();
        cy.get('#pad-live').should('not.have.attr', 'data-chapter', 'Today');
        cy.get('[data-test="peel-next"]').click();

        cy.get('#pad-live').should('have.attr', 'data-chapter', 'Journal');
    });

    /**
     * Test Description: A page where a list goes on has its button to add one more.
     */
    it('Adds from the pages where a list goes on, on the notebook', TEST_TAG_REGRESSION, () => {
        cy.viewport(390, 844);
        loadSample();
        Cypress._.times(12, (index) => seed('todos', { title: `Task ${index + 1}`, priority: 'normal', done: false }));
        seed('events', { title: 'Daily Sync', start: TODAY, time: '09:30', repeat: 'daily' });
        seedAccount('Bank').then(({ id: accountId }) => {
            Cypress._.times(12, (index) =>
                seed('transactions', {
                    date: TODAY,
                    kind: 'expense',
                    amount: 100,
                    accountId,
                    category: 'food',
                    note: `Meal ${index}`,
                }),
            );
        });

        const pages = [
            ['/notes', 1, 'open-note-modal'],
            ['/tasks', 1, 'open-task-modal'],
            ['/schedule', 1, 'schedule-new-event'],
            ['/schedule', 2, 'schedule-new-event'],
            ['/money', 1, 'money-new-tx'],
            ['/money', 2, 'money-new-tx'],
        ] as const;
        pages.forEach(([address, spreads, button]) => {
            appPage.visit(address);
            appPage.turnBook({ spreads });
            cy.get(`#pad-live [data-test="${button}"]`).click();
            cy.get('[data-test="modal-form"]').should('be.visible');
            modalPage.dismiss();
        });
    });

    /**
     * Test Description: The second half of a chapter adds from its own first page.
     */
    it('Adds from the second half of a chapter on the notebook', TEST_TAG_REGRESSION, () => {
        seedAccount('Bank');
        cy.viewport(390, 844);
        appPage.visit('/money');
        appPage.turnBook({ spreads: 1 });
        cy.get('#pad-live [data-test="money-new-tx"]').click();
        modalPage.dismiss();

        appPage.visit('/schedule');
        appPage.turnBook({ spreads: 1 });
        cy.get('#pad-live [data-test="schedule-new-event"]').click();
        cy.get('[data-test="event-title"]').type('Dentist');
        cy.get('[data-test="modal-submit"]').click();

        cy.get('#pad-live').should('contain.text', 'Dentist');
    });

    /**
     * Test Description: A page that cannot be printed is turned all the same.
     */
    it('Turns pages that cannot be printed', TEST_TAG_REGRESSION, () => {
        // Broken from the first load, so that no page is printed ahead of the turn.
        cy.on('window:before:load', (win) => {
            cy.stub(win.XMLSerializer.prototype, 'serializeToString').as('print').throws(new Error('no print'));
        });
        appPage.visit();
        appPage.turnBook({ open: 'front' });
        cy.get('@print').should('have.been.called');

        appPage.turnBook({ spreads: 1 });

        cy.get('#pc-shell [data-test="page-number"]').should('contain.text', 'p. 3-4');
    });

    /**
     * Test Description: A note added on a page that does not list it is turned to.
     */
    it('Turns to what is added on the front of the notebook', TEST_TAG_REGRESSION, () => {
        cy.viewport(390, 844);
        loadSample();
        appPage.visit('/notes');
        cy.get('#pad-live [data-test="open-note-modal"]').click();
        cy.get('[data-test="note-title"]').type('Written on the front');
        cy.get('[data-test="modal-submit"]').click();

        cy.get('#pad-live').should('contain.text', 'Written on the front');
    });

    /**
     * Test Description: A note added on the back of the notebook is turned to there.
     */
    it('Turns to what is added on the back of the notebook', TEST_TAG_REGRESSION, () => {
        cy.viewport(390, 844);
        loadSample();
        appPage.visit('/notes');
        appPage.turnBook({ spreads: 1 }, { flip: 'right' });
        appPage.checkBook({ padBack: 'Notes' });

        cy.get('#pad-live [data-test="open-note-modal"]').click();
        cy.get('[data-test="note-title"]').type('Written on the back');
        cy.get('[data-test="modal-submit"]').click();

        cy.get('#pad-live').should('contain.text', 'Written on the back');
        appPage.checkBook({ padBack: 'Notes' });
    });

    /**
     * Test Description: On the back, the tab of the open part goes to that part's first page.
     */
    it('Goes back to the first page of a part from its tab on the back', TEST_TAG_REGRESSION, () => {
        cy.viewport(390, 844);
        appPage.visit('/money');
        appPage.turnBook({ spreads: 1 }, { flip: 'right' });
        cy.get('[data-test="pad-back-next"]').click();

        cy.get('#pad-live [aria-current="page"][data-test^="section-"]').click();

        cy.get('[data-test="pad-back-pages"]').should('contain.text', '1 of ');
    });

    /**
     * Test Description: The notebook writes the trend after a list of accounts too long to share its page.
     */
    it('Writes the trend after a long list of accounts on the notebook', TEST_TAG_REGRESSION, () => {
        Cypress._.times(12, (index) => seedAccount(`Account ${index + 1}`));
        cy.viewport(390, 844);
        appPage.visit('/dashboard');
        cy.get('#pad-live').should('not.contain.text', TREND);

        // Three accounts on the first page, seven on the next, and the trend after the last two.
        appPage.turnBook({ spreads: 2 });

        cy.get('#pad-live').should('contain.text', TREND);
    });

    /**
     * Test Description: The tab of the open part, and a short pull on the first page, leave the notebook open.
     */
    it('Keeps the notebook open on a pull that is let go early', TEST_TAG_REGRESSION, () => {
        cy.viewport(390, 844);
        appPage.visit();
        appPage.turnBook({ open: 'front' });
        const pull = { eventConstructor: 'PointerEvent', button: 0, pointerId: 1, clientX: 200 };

        cy.get('[data-test="peel-prev"]').trigger('pointerdown', { ...pull, clientY: 150, force: true });
        cy.window().trigger('pointermove', { ...pull, clientY: 180 });
        cy.window().trigger('pointerup', { ...pull, clientY: 180 });

        appPage.checkBook({ cover: { front: false } });
    });

    /**
     * Test Description: Past the last page a button turns the notebook over, and the back leads round to it again.
     */
    it('Turns the notebook over from inside its back cover', TEST_TAG_REGRESSION, () => {
        cy.viewport(390, 664);
        appPage.visit('/journal');
        appPage.turnBook({ peel: 'next' }, { peel: 'next' });
        appPage.checkBook({ cover: { back: true } });

        cy.contains('button', 'Turn Notebook Over').click();
        appPage.checkBook({ padBack: 'Journal' });

        cy.contains('button', 'To front').click();
        appPage.checkBook({ cover: { back: true } });
        cy.contains('button', 'Pull Last Page Down').click();
        appPage.checkPad({ heading: 'Earlier days' });
    });

    /**
     * Test Description: The keyboard turns from the back cover to the back of the notebook and to the front again.
     */
    it('Turns from the back cover by the keyboard', TEST_TAG_REGRESSION, () => {
        cy.viewport(390, 844);
        appPage.visit('/journal');
        // The day to write on, the days before it, then the back cover.
        appPage.turnBook({ peel: 'next' }, { peel: 'next' });
        appPage.checkBook({ cover: { back: true } });

        ['pad-cover-action', 'pad-flip-icon', 'pad-bring-front'].forEach((control) => {
            cy.get(`[data-test="${control}"]`).filter(':visible').first().focus();
            // The app tells a keyboard from a pointer by the key; the button is then pressed as a browser would.
            cy.focused().trigger('keydown', { key: 'Enter' });
            cy.focused().then(([button]) => button.click());
            cy.get('#pad-live').should('be.visible');
            cy.focused().should('exist');
        });
    });
});
