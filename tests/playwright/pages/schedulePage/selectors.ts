import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

const selectors = (page: Page) => ({
    ...shellSelectors(page),
    newEventBtn: page.locator('[data-test="schedule-new-event"]'),
    recurringCard: page.locator('[data-test="recurring-series-card"]'),
    seriesRows: page.locator('[data-test="series-row"]'),
    seriesRow: (title: string) => page.locator('[data-test="series-row"]', { hasText: title }),
    editSeries: (title: string) =>
        page.locator('[data-test="series-row"]', { hasText: title }).getByRole('button', { name: `Edit ${title}` }),
    deleteSeries: (title: string) =>
        page.locator('[data-test="series-row"]', { hasText: title }).getByRole('button', { name: `Delete ${title}` }),
    agendaCard: page.locator('[data-test="agenda-card"]'),
    agendaRows: page.locator('[data-test="agenda-row"]'),
    agendaRow: (title: string) => page.locator('[data-test="agenda-row"]', { hasText: title }),
    editAgenda: (title: string, date?: string) =>
        page
            .locator('[data-test="agenda-row"]', { hasText: title })
            .filter({ hasText: date ?? '' })
            .first()
            .getByRole('button', { name: `Edit ${title}` }),
    deleteAgenda: (title: string, date?: string) =>
        page
            .locator('[data-test="agenda-row"]', { hasText: title })
            .filter({ hasText: date ?? '' })
            .first()
            .getByRole('button', { name: `Delete ${title}` }),
    pager: page.locator('[data-test="pager-schedule"]'),
    prevPage: page.locator('[data-test="subpage-prev-schedule"]'),
    nextPage: page.locator('[data-test="subpage-next-schedule"]'),
    eventTitleInput: page.locator('[data-test="event-title"]'),
});

export default selectors;
