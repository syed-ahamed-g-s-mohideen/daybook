import type { Page } from '@playwright/test';

const selectors = (page: Page) => ({
    error: page.locator('[data-test="error"]'), // failure banner
    titleInput: page.locator('[data-test="event-form"] [name="title"]'), // event title
    dateInput: page.locator('[data-test="event-form"] [name="start"]'), // first date
    timeInput: page.locator('[data-test="event-form"] [name="time"]'), // time of day
    repeatSelect: page.locator('[data-test="event-form"] [name="repeat"]'), // how often
    endInput: page.locator('[data-test="event-form"] [name="end"]'), // repeat until
    addButton: page.locator('[data-test="event-form"] [data-test="save"]'), // saves the event
    fromInput: page.locator('[data-test="from"]'), // first day of the list
    agenda: page.locator('[data-test="agenda"]'), // the list card
    entries: page.locator('[data-test="entry"]'), // one row per occurrence
    entry: (title: string) => page.locator('[data-test="entry"]', { hasText: title }), // rows of one event
    deleteEntry: (title: string, date: string) => page.getByRole('button', { name: `Delete ${title} on ${date}` }), // removes the event
});

export default selectors;
