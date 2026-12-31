import type { Page } from '@playwright/test';
import dashboard from '@pw/pages/dashboardPage/selectors';
import money from '@pw/pages/moneyPage/selectors';
import notes from '@pw/pages/notesPage/selectors';
import schedule from '@pw/pages/schedulePage/selectors';
import today from '@pw/pages/todayPage/selectors';

export type ChapterName = 'Today' | 'Dashboard' | 'Schedule' | 'Notes' | 'Money';

export type RouteInfo = {
    name: ChapterName;
    path: string;
    ready: (page: Page) => ReturnType<Page['locator']>;
};

// The exact 5 chapters of the Open-Book UI, each with an element visible once sample data has arrived.
export const ROUTES: RouteInfo[] = [
    { name: 'Today', path: './#/', ready: (page: Page) => today(page).taskRow('Renew the bike insurance') },
    { name: 'Dashboard', path: './#/dashboard', ready: (page: Page) => dashboard(page).accountRow('Bank') },
    { name: 'Schedule', path: './#/schedule', ready: (page: Page) => schedule(page).agendaRow('Team stand-up') },
    { name: 'Notes', path: './#/notes', ready: (page: Page) => notes(page).note('Book list') },
    { name: 'Money', path: './#/money', ready: (page: Page) => money(page).ledgerRow('Weekly shop') },
];
