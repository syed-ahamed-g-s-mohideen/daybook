import type { Page } from '@playwright/test';
import { addDays } from '../../../shared/dates';
import type { Api } from '@pw/utils/api';
import {
    verifyAmountsUnbroken,
    verifyColumnsApart,
    verifyNoSidewaysScroll,
    verifyNothingOutsideCards,
    verifyPagesFit,
    verifyRowButtonsBesideText,
    verifyShortWordsUnbroken,
} from '@pw/utils/layout';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import { ROUTES } from '@pw/utils/routes';
import { TODAY } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';

// The longest name and amount the API takes, with no space to wrap at.
const LONG = 'w'.repeat(120);
const MOST = 1_000_000_000_000;

/**
 * Fills a workspace with the longest names and largest amounts.
 * @param api - The API of the workspace.
 */
const seedLongest = async (api: Api) => {
    const { id: accountId } = await api.add('accounts', { name: LONG, type: 'bank', opening: MOST });
    const money = { accountId, amount: MOST, category: 'entertainment' };

    await api.add('todos', { title: LONG, priority: 'high', due: TODAY, done: false });
    await api.add('checklists', { name: LONG, items: [{ id: 'long', text: LONG, done: false }] });
    await api.add('events', { title: LONG, start: TODAY, time: '10:00', repeat: 'none' });
    await api.add('notes', { title: LONG, body: `https://example.com/${LONG}`, pinned: false });
    await api.add('transactions', { ...money, date: TODAY, kind: 'expense', note: LONG });
    await api.add('transactions', { ...money, date: TODAY, kind: 'income', note: LONG });
    await api.add('recurring', {
        ...money,
        name: LONG,
        kind: 'expense',
        every: 'weekly',
        start: TODAY,
        end: '2030-12-31',
    });
    for (const date of [TODAY, addDays(TODAY, -1)]) {
        await api.verifyCall('PUT', `/api/journal/${date}`, 200, { text: LONG, mood: 'great' });
    }
};

const AMOUNT_ROUTES = new Set(['Today', 'Dashboard', 'Money', 'Month', 'Recurring', 'Accounts']);

const ROW_ROUTES = new Set(['Today', 'To-do', 'Schedule']);

/**
 * Waits for the data of a page.
 * @param page - The page.
 * @returns A wait for each route.
 */
const readyFor = (page: Page) =>
    page
        .locator(
            [
                'task-row',
                'bill-row',
                'agenda-row',
                'sticky-note',
                'ledger-row',
                'dash-accounts',
                'checklist',
                'due-row',
                'payment-row',
                'account-row',
                'entry-row',
            ]
                .map((name) => `main [data-test="${name}"]`)
                .join(', '),
        )
        .filter({ hasText: LONG })
        .first();

for (const route of ROUTES) {
    // Test Description: long names and large amounts wrap inside.
    test(`${route.name} holds the longest names and amounts`, { tag: '@regression' }, async ({ page, api }) => {
        await seedLongest(api);
        await page.goto(route.path);
        await new BookShell(page).reveal(readyFor(page));
        await expect(readyFor(page)).toBeVisible();
        await expect(page.locator('[data-test="error"]')).toBeHidden();
        await expect(page.locator('main h1')).toBeVisible();

        await verifyNoSidewaysScroll(page);
        await verifyNothingOutsideCards(page);
        const checked = await verifyAmountsUnbroken(page);
        expect(checked, 'amounts checked').toBeGreaterThanOrEqual(AMOUNT_ROUTES.has(route.name) ? 1 : 0);
    });

    // Test Description: a page of the book of a computer does not scroll, so the longest names must still fit on it.
    test(`${route.name} fits them on the pages of the book`, { tag: '@regression' }, async ({ page, api }) => {
        await page.setViewportSize({ width: 1280, height: 720 });
        await seedLongest(api);
        await page.goto(route.path);
        await new BookShell(page).reveal(readyFor(page));
        await expect(readyFor(page)).toBeVisible();

        await verifyPagesFit(page);
    });

    // Test Description: the same holds on the narrowest phone the app is made for.
    test(`${route.name} holds them at 375 pixels`, { tag: '@regression' }, async ({ page, api }, testInfo) => {
        // eslint-disable-next-line playwright/no-skipped-test -- chromium already checks Chromium at 375px
        test.skip(testInfo.project.name === 'phone', 'chromium already covers 375px');
        await page.setViewportSize({ width: 375, height: 800 });
        await seedLongest(api);
        await page.goto(route.path);
        await new BookShell(page).reveal(readyFor(page));
        await expect(readyFor(page)).toBeVisible();
        await expect(page.locator('[data-test="error"]')).toBeHidden();
        await expect(page.locator('main h1')).toBeVisible();

        await verifyNoSidewaysScroll(page);
        await verifyNothingOutsideCards(page);
        const checked = await verifyAmountsUnbroken(page);
        expect(checked, 'amounts checked').toBeGreaterThanOrEqual(AMOUNT_ROUTES.has(route.name) ? 1 : 0);
        await verifyShortWordsUnbroken(page);
        await verifyColumnsApart(page);
    });

    // Test Description: short words stay whole on a narrow phone.
    test(
        `${route.name} keeps everyday rows tidy at 375 pixels`,
        { tag: '@regression' },
        async ({ page, api }, testInfo) => {
            // eslint-disable-next-line playwright/no-skipped-test -- chromium already checks Chromium at 375px
            test.skip(testInfo.project.name === 'phone', 'chromium already covers 375px');
            await page.setViewportSize({ width: 375, height: 800 });
            await api.loadSample();
            await page.goto(route.path);
            await new BookShell(page).reveal(route.ready(page));
            await expect(route.ready(page).first()).toBeVisible();

            await verifyShortWordsUnbroken(page);
            const rows = await verifyRowButtonsBesideText(page);
            expect(rows, 'rows checked').toBeGreaterThanOrEqual(ROW_ROUTES.has(route.name) ? 1 : 0);
        },
    );
}
