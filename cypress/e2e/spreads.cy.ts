import appPage, { type ChapterName } from '@support/pages/appPage/appPage';
import checklistsPage from '@support/pages/checklistsPage/checklistsPage';
import journalPage from '@support/pages/journalPage/journalPage';
import recurringPage from '@support/pages/recurringPage/recurringPage';
import todayPage from '@support/pages/todayPage/todayPage';
import { loadSample, seed, seedAccount } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { refuseWebGl } from '@support/utils/graphics';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

const SPREADS = 30; // open pairs of pages in the sample book on its test date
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
        refuseWebGl();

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

        appPage.turnBook({ pager: { list: 'moneyPage', dir: 'next' } });
        cy.location('hash').should('eq', '#/money/month');

        // The tab of the open chapter, now at the top, goes back to its first page.
        appPage.checkPad({ topTab: 'money' });
        appPage.turnBook({ topTab: true });
        cy.location('hash').should('eq', '#/money');
        appPage.checkPad({ topTab: false });
    });

    for (const { name, width, height } of [
        { name: 'a phone', width: 390, height: 844 },
        { name: 'a tablet', width: 768, height: 1024 },
    ]) {
        /**
         * Test Description: The notebook turns page by page through a section, whose tab moves to the top.
         */
        it(`Turns through the pages of a section on ${name}`, TEST_TAG_REGRESSION, () => {
            const later: ChapterName[] = ['notes', 'money', 'journal'];
            const turned = { topTab: 'schedule' as const, bottomTabs: later, heading: 'Schedule, continued' };

            cy.viewport(width, height);
            cy.request('DELETE', '/api/data');
            Cypress._.range(8, 24).forEach((hour) => {
                const time = `${String(hour).padStart(2, '0')}:00`;

                seed('events', { title: `Event ${hour}`, start: TODAY, time, repeat: 'none' });
            });
            appPage.visit('/schedule');
            appPage.checkPage({ part: 'ready' });
            appPage.checkPad({ topTab: false, bottomTabs: ['schedule', ...later], edges: 3 });

            appPage.turnBook({ spreads: 1 });
            appPage.checkPad(turned);
            appPage.turnBook({ spreads: 1 });
            appPage.checkPad(turned);
            appPage.turnBook({ spreads: 1 });
            appPage.checkChapter('notes', 'Pinned Notes', 'pad');
            appPage.checkPad({ topTab: false, bottomTabs: later });

            // Back through the rolled page, and then to the first page by the tab at the top.
            appPage.turnBook({ rolledPage: true });
            appPage.checkPad(turned);
            appPage.turnBook({ topTab: true });
            appPage.checkPad({ topTab: false, bottomTabs: ['schedule', ...later], heading: 'Routines & Highlights' });
        });
    }

    /**
     * Test Description: The back of the notebook turns its own pages and leaves the front where it was.
     */
    it('Turns the pages on the back of the notebook by themselves', TEST_TAG_REGRESSION, () => {
        const next = { pager: { list: 'moneyPage', dir: 'next' as const } };

        cy.viewport(390, 844);
        appPage.visit('/money/month');
        appPage.turnBook({ flip: 'right' });
        appPage.checkBook({ padBack: 'Money' });

        appPage.turnBook(next);
        appPage.checkPad({ heading: 'Due in January' });
        appPage.turnBook(next);
        appPage.checkPad({ heading: 'Recurring' });
        appPage.turnBook({ flip: 'right' });
        cy.location('hash').should('eq', '#/money/month');
        appPage.checkPad({ topTab: 'money', heading: 'Due in January' });

        // "Open on Front" takes the page of the back to the front.
        appPage.turnBook({ flip: 'right' }, next, next, { bringFront: true });
        cy.location('hash').should('eq', '#/money/recurring');
        appPage.checkPad({ topTab: 'money', heading: 'Recurring' });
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

        journalPage.configureJournal({ open: '2026-01-13' });
        journalPage.checkJournal({ weekday: 'Tuesday' });

        appPage.goTo('notes', 'pad');
        appPage.turnBook({ pager: { list: 'notes', dir: 'next' } });
        appPage.checkPad({ heading: 'Notes, continued' });
        appPage.turnBook({ pager: { list: 'notes', dir: 'prev' } });
        appPage.checkPad({ heading: 'Pinned Notes' });
    });
});
