import type { Page } from '@playwright/test';
import accounts from '@pw/pages/accountsPage/selectors';
import checklists from '@pw/pages/checklistsPage/selectors';
import month from '@pw/pages/monthPage/selectors';
import notes from '@pw/pages/notesPage/selectors';
import overview from '@pw/pages/overviewPage/selectors';
import recurring from '@pw/pages/recurringPage/selectors';
import schedule from '@pw/pages/schedulePage/selectors';
import tasks from '@pw/pages/tasksPage/selectors';
import transactions from '@pw/pages/transactionsPage/selectors';
import { SAMPLE } from '../../sample';

export type ChapterName = 'Today' | 'Dashboard' | 'Schedule' | 'Notes' | 'Money';

export type RouteInfo = {
    name: ChapterName | 'To-do' | 'Checklists' | 'Month' | 'Recurring' | 'Accounts';
    chapter?: ChapterName; // for a page behind the first one of a chapter
    path: string;
    ready: (page: Page) => ReturnType<Page['locator']>;
};

// The chapters and their pages, each with an element that needs data.
export const ROUTES: RouteInfo[] = [
    {
        name: 'Today',
        path: './#/',
        /**
         * Finds a task of the sample data.
         * @param page - The page.
         * @returns What shows that the page is ready.
         */
        ready: (page: Page) => tasks(page).row(SAMPLE.task),
    },
    {
        name: 'To-do',
        chapter: 'Today',
        path: './#/tasks',
        /**
         * Waits for a task of the sample data.
         * @param page - The page.
         * @returns What shows that the page is ready.
         */
        ready: (page: Page) => tasks(page).row('Call the plumber'),
    },
    {
        name: 'Checklists',
        chapter: 'Today',
        path: './#/checklists',
        /**
         * Waits for the checklist.
         * @param page - The page.
         * @returns What shows that the page is ready.
         */
        ready: (page: Page) => checklists(page).card('Packing'),
    },
    {
        name: 'Dashboard',
        path: './#/dashboard',
        /**
         * Finds an account of the sample data.
         * @param page - The page.
         * @returns What shows that the page is ready.
         */
        ready: (page: Page) => overview(page).accountRow('Bank'),
    },
    {
        name: 'Schedule',
        path: './#/schedule',
        /**
         * Finds an event of the sample data.
         * @param page - The page.
         * @returns What shows that the page is ready.
         */
        ready: (page: Page) => schedule(page).agendaRow(SAMPLE.event.title),
    },
    {
        name: 'Notes',
        path: './#/notes',
        /**
         * Finds a note of the sample data.
         * @param page - The page.
         * @returns What shows that the page is ready.
         */
        ready: (page: Page) => notes(page).note('Book list'),
    },
    {
        name: 'Money',
        path: './#/money',
        /**
         * Finds an entry of the sample data.
         * @param page - The page.
         * @returns What shows that the page is ready.
         */
        ready: (page: Page) => transactions(page).row('Weekly shop'),
    },
    {
        name: 'Month',
        chapter: 'Money',
        path: './#/money/month',
        /**
         * Finds a payment of the sample data.
         * @param page - The page.
         * @returns What shows that the page is ready.
         */
        ready: (page: Page) => month(page).due('Rent'),
    },
    {
        name: 'Recurring',
        chapter: 'Money',
        path: './#/money/recurring',
        /**
         * Waits for a recurring payment.
         * @param page - The page.
         * @returns What shows that the page is ready.
         */
        ready: (page: Page) => recurring(page).listed('Rent'),
    },
    {
        name: 'Accounts',
        chapter: 'Money',
        path: './#/money/accounts',
        /**
         * Waits for an account.
         * @param page - The page.
         * @returns What shows that the page is ready.
         */
        ready: (page: Page) => accounts(page).row('Bank'),
    },
];
