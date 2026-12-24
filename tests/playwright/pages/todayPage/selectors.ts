import type { Page } from '@playwright/test';

const selectors = (page: Page) => ({
    heading: page.locator('[data-test="title"]'), // page heading
    navLink: (name: string) => page.locator(`[data-test="nav-${name.toLowerCase()}"]`), // one menu link
    welcome: page.locator('[data-test="welcome"]'), // card shown while there is no data
    loadSample: page.locator('[data-test="load-sample"]'), // fills in made-up data
    spent: page.locator('[data-test="spent"]'), // spent this month
    income: page.locator('[data-test="income"]'), // received this month
    dueTasks: page.locator('[data-test="due-tasks"]'), // tasks due today or earlier
    dueTask: (title: string) => page.locator('[data-test="due-tasks"]').getByRole('checkbox', { name: title }), // tick box of a due task
    events: page.locator('[data-test="events"]'), // today's schedule
    eventRows: page.locator('[data-test="events"] li'), // one per event
    payments: page.locator('[data-test="payments"]'), // payments in the next week
    payment: (name: string) => page.locator('[data-test="payments"] li', { hasText: name }), // one coming payment
    markPaid: (name: string) =>
        page.locator('[data-test="payments"] li', { hasText: name }).getByRole('button', { name: 'Mark paid' }), // pays it
});

export default selectors;
