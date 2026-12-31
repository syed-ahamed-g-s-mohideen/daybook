import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

/**
 * Builds the locators of the schedule page.
 * @param page - The page to look in.
 * @returns The locators.
 */
const selectors = (page: Page) => ({
    ...shellSelectors(page),
    newEventBtn: page.locator('[data-test="schedule-new-event"]'),
    newEventFromToday: page.locator('[data-test="open-ev-modal"]'),
    seriesCard: page.locator('[data-test="recurring-series-card"]'),
    seriesRows: page.locator('[data-test="series-row"]'),
    /**
     * Finds the row of a repeating event.
     * @param title - Its title, as shown.
     * @returns The locator.
     */
    seriesRow: (title: string) =>
        page.locator('[data-test="series-row"]', {
            has: page.getByRole('button', { name: `Edit ${title}`, exact: true }),
        }),
    agendaCard: page.locator('[data-test="agenda-card"]'),
    agendaRows: page.locator('[data-test="agenda-row"]'),
    /**
     * Finds the row of an event in the agenda.
     * @param title - Its title, as shown.
     * @returns The locator.
     */
    agendaRow: (title: string) =>
        page.locator('[data-test="agenda-row"]', {
            has: page.getByRole('button', { name: `Edit ${title}`, exact: true }),
        }),
    edit: {
        /**
         * Finds the edit button of a repeating event.
         * @param title - Its title, as shown.
         * @returns The locator.
         */
        series: (title: string) =>
            page.locator('[data-test="series-row"]').getByRole('button', { name: `Edit ${title}`, exact: true }),
        /**
         * Finds the edit button of an event in the agenda.
         * @param title - Its title, as shown.
         * @returns The locator.
         */
        agenda: (title: string) =>
            page.locator('[data-test="agenda-row"]').getByRole('button', { name: `Edit ${title}`, exact: true }),
    },
    remove: {
        /**
         * Finds the delete button of a repeating event.
         * @param title - Its title, as shown.
         * @returns The locator.
         */
        series: (title: string) =>
            page.locator('[data-test="series-row"]').getByRole('button', { name: `Delete ${title}`, exact: true }),
        /**
         * Finds the delete button of an event in the agenda.
         * @param title - Its title, as shown.
         * @returns The locator.
         */
        agenda: (title: string) =>
            page.locator('[data-test="agenda-row"]').getByRole('button', { name: `Delete ${title}`, exact: true }),
    },
    pager: page.locator('[data-test="pager-schedule"]'),
    prevPage: page.locator('[data-test="subpage-prev-schedule"]'),
    nextPage: page.locator('[data-test="subpage-next-schedule"]'),
});

export default selectors;
