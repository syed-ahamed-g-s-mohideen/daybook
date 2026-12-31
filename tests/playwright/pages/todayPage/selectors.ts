import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

/**
 * Builds the locators of the Today page.
 * @param page - The page to look in.
 * @returns The locators.
 */
const selectors = (page: Page) => ({
    ...shellSelectors(page),
    emptyBanner: page.locator('[data-test="empty-banner"]'), // shown when Today has no data
    loadSampleBtn: page.locator('[data-test="load-sample"]'), // loads sample data from empty banner
    kpiSpent: page.locator('[data-test="kpi-spent"]'), // spent this month card
    kpiReceived: page.locator('[data-test="kpi-received"]'), // received this month card
    kpiFigure: 'p:nth-child(2)', // amount under the heading of a card
    billsCard: page.locator('[data-test="bills-card"]'), // Bills Needing Action section
    billRows: page.locator('[data-test="bill-row"]'), // all recurring bill rows
    stampPaid: page.locator('[data-test="stamp-paid"]'), // PAID stamps
    tasksCard: page.locator('[data-test="tasks-card"]'), // Due Tasks section
    taskRows: page.locator('[data-test="task-row"]'), // visible task rows
    seeAllTasks: page.locator('[data-test="see-all-tasks"]'), // link to the To-do page
    open: {
        bill: page.locator('[data-test="open-bill-modal"]'),
        task: page.locator('[data-test="open-task-modal"]'),
        tx: page.locator('[data-test="open-tx-modal"]'),
        event: page.locator('[data-test="open-ev-modal"]'),
    },
    scheduleCard: page.locator('[data-test="today-schedule-card"]'), // On Today's Schedule section
    eventRows: page.locator('[data-test="today-event-row"]'), // today's event rows
    /**
     * Finds one of today's events.
     * @param title - Its title, as shown.
     * @returns The locator.
     */
    eventRow: (title: string) =>
        page.locator('[data-test="today-event-row"]', {
            has: page.getByRole('button', { name: `Edit ${title}`, exact: true }),
        }),
    /**
     * Finds the edit button of one of today's events.
     * @param title - Its title, as shown.
     * @returns The locator.
     */
    editEvent: (title: string) =>
        page.locator('[data-test="today-event-row"]').getByRole('button', { name: `Edit ${title}`, exact: true }),
    /**
     * Finds the delete button of one of today's events.
     * @param title - Its title, as shown.
     * @returns The locator.
     */
    deleteEvent: (title: string) =>
        page.locator('[data-test="today-event-row"]').getByRole('button', { name: `Delete ${title}`, exact: true }),
});

export default selectors;
