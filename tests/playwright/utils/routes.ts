import type { Page } from '@playwright/test';
import accounts from '@pw/pages/accountsPage/selectors';
import checklists from '@pw/pages/checklistsPage/selectors';
import dashboard from '@pw/pages/dashboardPage/selectors';
import money from '@pw/pages/moneyPage/selectors';
import notes from '@pw/pages/notesPage/selectors';
import recurring from '@pw/pages/recurringPage/selectors';
import schedule from '@pw/pages/schedulePage/selectors';
import today from '@pw/pages/todayPage/selectors';

export type ChapterName = 'Today' | 'Dashboard' | 'Schedule' | 'Notes' | 'Money';

export type RouteInfo = {
    name: ChapterName | 'To-do' | 'Checklists' | 'Month' | 'Recurring' | 'Accounts';
    chapter?: ChapterName; // for a page behind the first one of a chapter
    path: string;
    ready: (page: Page) => ReturnType<Page['locator']>;
};

// The 5 chapters of the Open-Book UI and the pages behind them, each with an element visible once sample data has arrived.
export const ROUTES: RouteInfo[] = [
    { name: 'Today', path: './#/', ready: (page: Page) => today(page).taskRow('Renew the bike insurance') },
    {
        name: 'To-do',
        chapter: 'Today',
        path: './#/tasks',
        ready: (page: Page) => today(page).taskRow('Call the plumber'),
    },
    {
        name: 'Checklists',
        chapter: 'Today',
        path: './#/checklists',
        ready: (page: Page) => checklists(page).card('Packing'),
    },
    { name: 'Dashboard', path: './#/dashboard', ready: (page: Page) => dashboard(page).accountRow('Bank') },
    { name: 'Schedule', path: './#/schedule', ready: (page: Page) => schedule(page).agendaRow('Team stand-up') },
    { name: 'Notes', path: './#/notes', ready: (page: Page) => notes(page).note('Book list') },
    { name: 'Money', path: './#/money', ready: (page: Page) => money(page).ledgerRow('Weekly shop') },
    { name: 'Month', chapter: 'Money', path: './#/money/month', ready: (page: Page) => money(page).due('Rent') },
    {
        name: 'Recurring',
        chapter: 'Money',
        path: './#/money/recurring',
        ready: (page: Page) => recurring(page).listed('Rent'),
    },
    {
        name: 'Accounts',
        chapter: 'Money',
        path: './#/money/accounts',
        ready: (page: Page) => accounts(page).listed('Bank'),
    },
];
