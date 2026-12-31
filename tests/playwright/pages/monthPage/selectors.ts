import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

/**
 * Builds the locators of the month page.
 * @param page - The page to look in.
 * @returns The locators.
 */
const selectors = (page: Page) => ({
    ...shellSelectors(page),
    month: page.locator('[data-test="month"]'), // month picker
    /**
     * Finds the button that moves to the month before or after.
     * @param dir - Which way.
     * @returns The locator.
     */
    step: (dir: 'Previous' | 'Next') => page.getByRole('button', { name: `${dir} month`, exact: true }),
    /**
     * Finds one total of the month.
     * @param name - Its name, as shown.
     * @returns The locator.
     */
    total: (name: string) => page.locator(`[data-test="month-${name}"]`),
    /**
     * Finds one payment of the month.
     * @param name - Its name, as shown.
     * @returns The locator.
     */
    due: (name: string) => page.locator('[data-test="due-row"]', { hasText: name }),
    dueRows: page.locator('[data-test="due-row"]'),
    year: page.locator('[data-test="year-card"]'),
    yearRows: page.locator('[data-test="year-row"]'),
    /**
     * Finds one month of the year table.
     * @param month - Short name of the month, such as "Jun".
     * @returns The locator.
     */
    yearRow: (month: string) => page.locator('[data-test="year-row"]', { hasText: month }),
});

export default selectors;
