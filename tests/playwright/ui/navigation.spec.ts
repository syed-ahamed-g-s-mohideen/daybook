import { tabTo } from '@pw/utils/keyboard';
import { MoneyPage } from '@pw/pages/moneyPage/moneyPage';
import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { verifyNoSidewaysScroll } from '@pw/utils/layout';
import { ROUTES } from '@pw/utils/routes';
import { expect, test } from '@pw/fixtures/test';

// Test Description: every page is reachable from the menu and the menu marks where you are.
test('the menu reaches every page', { tag: '@smoke' }, async ({ page }) => {
    const today = new TodayPage(page);
    await today.open();

    for (const name of ['Dashboard', 'Schedule', 'To-do', 'Checklists', 'Notes', 'Money', 'Settings', 'Today']) {
        await today.goTo(name);
        await expect(today.selectors.heading).toHaveText(name);
        await today.verifyCurrentLink(name);
    }
});

// Test Description: the four money tabs each open their own page.
test('the money tabs open their pages', { tag: '@regression' }, async ({ page }) => {
    const money = new MoneyPage(page);
    await money.open();

    for (const [tab, heading] of [
        ['Transactions', 'Transactions'],
        ['Recurring', 'Recurring'],
        ['Accounts', 'Accounts'],
        ['Overview', 'Money'],
    ]) {
        await money.openTab(tab);
        await expect(money.selectors.heading).toHaveText(heading);
    }
});

for (const route of ROUTES) {
    // Test Description: with data loaded, the page never needs sideways scrolling.
    test(`${route.name} fits the screen`, { tag: '@regression' }, async ({ page, api }) => {
        await api.loadSample();
        await page.goto(route.path);
        await expect(route.ready(page).first()).toBeVisible();

        await verifyNoSidewaysScroll(page);
    });
}

// Test Description: the menu works from the keyboard alone, and Enter opens the focused page.
test('the menu works from the keyboard', { tag: '@regression' }, async ({ page, browserName }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- this browser cannot do what the test is about
    test.skip(browserName === 'webkit', 'Safari leaves links out of the Tab order unless a setting is on');
    const today = new TodayPage(page);
    await today.open();

    await tabTo(page, today.selectors.navLink('Notes'));
    await page.keyboard.press('Enter');

    await expect(today.selectors.heading).toHaveText('Notes');
    await today.verifyCurrentLink('Notes');
});
