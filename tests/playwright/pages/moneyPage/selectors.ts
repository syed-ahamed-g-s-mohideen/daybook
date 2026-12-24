import type { Page } from '@playwright/test';

const selectors = (page: Page) => ({
    tab: (name: string) => page.locator(`[data-test="tab-${name.toLowerCase()}"]`), // money section tab
    heading: page.locator('[data-test="title"]'), // page heading
    error: page.locator('[data-test="error"]'), // failure banner
    monthInput: page.locator('[data-test="month"]'), // chosen month
    received: page.locator('[data-test="income"]'), // received in the month
    spent: page.locator('[data-test="expense"]'), // spent in the month
    leftOver: page.locator('[data-test="net"]'), // received less spent
    stillToPay: page.locator('[data-test="to-pay"]'), // unpaid recurring payments
    categories: page.locator('[data-test="categories"] li'), // spending by category
    noSpending: page.locator('[data-test="categories"] [data-test="empty"]'), // nothing spent
    due: (name: string) => page.locator('[data-test="due"] li', { hasText: name }), // one payment of the month
    markPaid: (name: string) =>
        page.locator('[data-test="due"] li', { hasText: name }).getByRole('button', { name: 'Mark paid' }), // pays it
    yearRow: (month: string) => page.locator('[data-test="year"] tbody tr', { hasText: month }), // one month's totals
    yearSpent: (month: string) => page.locator('[data-test="year"] tbody tr', { hasText: month }).locator('td').nth(2), // spent column
    recurringCost: page.locator('[data-test="recurring-cost"]'), // average cost of recurring payments
});

export default selectors;
