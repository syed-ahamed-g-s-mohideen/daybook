import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

/**
 * Builds the locators of the journal.
 * @param page - The page to look in.
 * @returns The locators.
 */
const selectors = (page: Page) => ({
    ...shellSelectors(page),
    weekday: page.locator('[data-test="day-heading"]'),
    date: page.locator('[data-test="day-date"]'),
    prev: page.locator('[data-test="day-prev"]'),
    next: page.locator('[data-test="day-next"]'),
    today: page.locator('[data-test="day-today"]'),
    /**
     * Finds the word of a mood.
     * @param mood - The mood.
     * @returns The locator.
     */
    mood: (mood: string) => page.locator(`[data-test="day-mood-${mood}"]`),
    text: page.locator('[data-test="day-text"]'),
    status: page.locator('[data-test="day-status"]'),
    failed: page.locator('[data-test="day-failed"]'),
    retry: page.locator('[data-test="day-retry"]'),
    loadFailed: page.locator('[data-test="day-page"] [data-test="part-failed"]'),
    entries: page.locator('[data-test="entry-row"] button'), // earlier days in sight
    /**
     * Finds an earlier day in the list.
     * @param date - Its date as YYYY-MM-DD.
     * @returns The locator.
     */
    entry: (date: string) => page.locator(`[data-test="entry-${date}"]`),
});

export default selectors;
