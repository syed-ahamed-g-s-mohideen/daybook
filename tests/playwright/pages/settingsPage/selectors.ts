import type { Page } from '@playwright/test';

const selectors = (page: Page) => ({
    status: page.locator('[data-test="status"]'), // what was just done
    currency: page.locator('[data-test="currency-select"]'), // currency shown
    sampleButton: page.getByRole('button', { name: 'Replace with sample data' }), // overwrites with made-up data
    deleteAllButton: page.getByRole('button', { name: 'Delete everything' }), // empties the app
});

export default selectors;
