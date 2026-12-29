import type { Page } from '@playwright/test';
import accounts from '@pw/pages/accountsPage/selectors';
import checklists from '@pw/pages/checklistsPage/selectors';
import money from '@pw/pages/moneyPage/selectors';
import notes from '@pw/pages/notesPage/selectors';
import recurring from '@pw/pages/recurringPage/selectors';
import schedule from '@pw/pages/schedulePage/selectors';
import settings from '@pw/pages/settingsPage/selectors';
import tasks from '@pw/pages/tasksPage/selectors';
import today from '@pw/pages/todayPage/selectors';
import transactions from '@pw/pages/transactionsPage/selectors';

// Each page, with something that shows only once its sample data has arrived.
export const ROUTES = [
    { name: 'Today', path: './#/', ready: (page: Page) => today(page).dueTask('Renew the bike insurance') },
    {
        name: 'Dashboard',
        path: './#/dashboard',
        ready: (page: Page) => page.locator('[data-test="dashboard-account"]', { hasText: 'Bank' }),
    },
    { name: 'Schedule', path: './#/schedule', ready: (page: Page) => schedule(page).entry('Dentist') },
    { name: 'To-do', path: './#/tasks', ready: (page: Page) => tasks(page).row('Call the plumber') },
    { name: 'Checklists', path: './#/checklists', ready: (page: Page) => checklists(page).item('Packing', 'Passport') },
    { name: 'Notes', path: './#/notes', ready: (page: Page) => notes(page).note('Book list') },
    { name: 'Money', path: './#/money', ready: (page: Page) => money(page).yearRow('2026-12') },
    {
        name: 'Transactions',
        path: './#/money/transactions',
        ready: (page: Page) => transactions(page).row('Weekly shop'),
    },
    { name: 'Recurring', path: './#/money/recurring', ready: (page: Page) => recurring(page).row('Music') },
    { name: 'Accounts', path: './#/money/accounts', ready: (page: Page) => accounts(page).row('Bank') },
    { name: 'Settings', path: './#/settings', ready: (page: Page) => settings(page).currency },
];
