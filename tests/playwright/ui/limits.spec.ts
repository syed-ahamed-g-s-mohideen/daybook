import type { Page } from '@playwright/test';
import type { Api } from '@pw/utils/api';
import {
    verifyColumnsApart,
    verifyAmountsUnbroken,
    verifyNoSidewaysScroll,
    verifyNothingOutsideCards,
    verifyRowButtonsBesideText,
    verifyShortWordsUnbroken,
} from '@pw/utils/layout';
import { ROUTES } from '@pw/utils/routes';
import { TODAY } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';

// The longest name and amount the API takes, with no space to wrap at.
const LONG = 'w'.repeat(120);
const MOST = 1_000_000_000_000;

const seedLongest = async (api: Api) => {
    const { id: accountId } = await api.add('accounts', { name: LONG, type: 'bank', opening: MOST });
    const money = { accountId, amount: MOST, category: 'entertainment' };

    await api.add('todos', { title: LONG, priority: 'high', due: TODAY, done: false });
    await api.add('events', { title: LONG, start: TODAY, time: '10:00', repeat: 'none' });
    await api.add('notes', { title: LONG, body: `https://example.com/${LONG}`, pinned: false });
    await api.add('checklists', { name: LONG, items: [{ id: 'a', text: LONG, done: false }] });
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
    // Due this month and not yet received, so every total card has its largest figure.
    await api.add('recurring', { ...money, name: LONG, kind: 'income', every: 'weekly', start: TODAY });
};

const AMOUNT_ROUTES = new Set(['Today', 'Dashboard', 'Money']);

const readyFor = (page: Page, routeName: string) =>
    routeName === 'Settings'
        ? page.locator('[data-test="currency-select"]')
        : page.locator('main li, main [data-test="checklist"], main p').filter({ hasText: LONG }).first();

for (const route of ROUTES) {
    // Test Description: the longest names and largest amounts wrap inside the page and its cards.
    test(`${route.name} holds the longest names and amounts`, { tag: '@regression' }, async ({ page, api }) => {
        await seedLongest(api);
        await page.goto(route.path);
        await expect(readyFor(page, route.name)).toBeVisible();
        await expect(page.locator('[data-test="error"]')).toBeHidden();
        await expect(page.locator('main h1')).toBeVisible();

        await verifyNoSidewaysScroll(page);
        await verifyNothingOutsideCards(page);
        const checked = await verifyAmountsUnbroken(page);
        expect(checked, 'amounts checked').toBeGreaterThanOrEqual(AMOUNT_ROUTES.has(route.name) ? 1 : 0);
    });

    // Test Description: the same holds on the narrowest phone the app is made for.
    test(`${route.name} holds them at 375 pixels`, { tag: '@regression' }, async ({ page, api }, testInfo) => {
        // eslint-disable-next-line playwright/no-skipped-test -- chromium already checks Chromium at 375px
        test.skip(testInfo.project.name === 'phone', 'chromium already covers 375px');
        await page.setViewportSize({ width: 375, height: 800 });
        await seedLongest(api);
        await page.goto(route.path);
        await expect(readyFor(page, route.name)).toBeVisible();
        await expect(page.locator('[data-test="error"]')).toBeHidden();
        await expect(page.locator('main h1')).toBeVisible();

        await verifyNoSidewaysScroll(page);
        await verifyNothingOutsideCards(page);
        const checked = await verifyAmountsUnbroken(page);
        expect(checked, 'amounts checked').toBeGreaterThanOrEqual(AMOUNT_ROUTES.has(route.name) ? 1 : 0);
        await verifyShortWordsUnbroken(page);
        await verifyColumnsApart(page);
    });

    // Test Description: with everyday data on a narrow phone, short words stay whole and rows stay on one line.
    test(
        `${route.name} keeps everyday rows tidy at 375 pixels`,
        { tag: '@regression' },
        async ({ page, api }, testInfo) => {
            // eslint-disable-next-line playwright/no-skipped-test -- chromium already checks Chromium at 375px
            test.skip(testInfo.project.name === 'phone', 'chromium already covers 375px');
            await page.setViewportSize({ width: 375, height: 800 });
            await api.loadSample();
            await page.goto(route.path);
            await expect(route.ready(page)).toBeVisible();

            await verifyShortWordsUnbroken(page);
            await verifyRowButtonsBesideText(page);
        },
    );
}
