import appPage, { type ChapterName } from '@support/pages/appPage/appPage';
import todayPage from '@support/pages/todayPage/todayPage';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

const SPREADS = 27; // open pairs of pages in the sample book on its test date
const CHAPTERS: ChapterName[] = ['today', 'dashboard', 'schedule', 'notes', 'money'];
const numbers = (spread: number) => `p. ${spread * 2 - 1}-${spread * 2} of ${SPREADS * 2}`;

describe('The book by spreads', () => {
    beforeEach(() => {
        todayPage.open();
        todayPage.loadSample();
        appPage.verifyBook({ pages: numbers(1) });
    });

    /**
     * Test Description: Turns corner by corner through every spread of the sample book, up to the back cover.
     */
    it('Numbers every spread up to the back cover', TEST_TAG_SMOKE, () => {
        Cypress._.times(SPREADS - 1, (turned) => {
            appPage.turnSpreads(1);
            appPage.verifyBook({ pages: numbers(turned + 2) });
        });

        appPage.turnByPeel('next');
        appPage.verifyCover('back', true);
    });

    /**
     * Test Description: Rules off a long list only while it goes on, and leaves the right page blank where it ends left.
     */
    it('Rules off a list until its last page and leaves the odd page blank', TEST_TAG_REGRESSION, () => {
        appPage.visit('/schedule');
        appPage.verifyBook({ pages: numbers(12), goesOn: true });
        appPage.turnSpreads(3);
        appPage.verifyBook({ pages: numbers(15), chapter: 'schedule', goesOn: false });

        appPage.visit('/tasks');
        appPage.verifyBook({ pages: numbers(3) });
        appPage.turnSpreads(2);
        appPage.verifyBook({ pages: numbers(5), blankPage: true });
        appPage.turnSpreads(-1);
        appPage.verifyBook({ pages: numbers(4), blankPage: false });
    });

    /**
     * Test Description: Keeps each tab with the first page of its chapter, and opens that page from the tab.
     */
    it('Keeps each tab with the first page of its chapter', TEST_TAG_REGRESSION, () => {
        appPage.verifyBook({ leftTabs: [], rightTabs: CHAPTERS, joinedTabs: ['today'] });
        appPage.turnSpreads(1);
        appPage.verifyBook({ leftTabs: ['today'], rightTabs: CHAPTERS.slice(1), joinedTabs: ['today'] });
        appPage.turnSpreads(1);
        appPage.verifyBook({ chapter: 'today', joinedTabs: [] });

        appPage.goTo('notes');
        appPage.verifyBook({ pages: numbers(16), chapter: 'notes', joinedTabs: ['notes'] });
    });
});
