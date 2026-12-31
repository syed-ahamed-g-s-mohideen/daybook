import type { Locator } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import { tabTo } from '@pw/utils/keyboard';
import { ROUTES } from '@pw/utils/routes';
import { expect, test } from '@pw/fixtures/test';

// Test Description: empty hash opens the closed front cover; clicking Open Journal opens Today directly.
test('closed cover opens the journal on Today', { tag: '@smoke' }, async ({ page, api }) => {
    await api.loadSample();
    const shell = new BookShell(page);
    await page.goto('./');

    await expect(shell.selectors.closedCoverFront).toBeVisible();
    await shell.selectors.openJournalBtn.click();

    await expect(shell.selectors.closedCoverFront).toBeHidden();
    await expect(page).toHaveURL(/#\/$/);
    await shell.verifyCurrentChapter('Today');
});

// Test Description: every one of the 5 chapter tabs navigates cleanly and marks aria-current="page".
test('the chapter tabs reach all five chapters', { tag: '@smoke' }, async ({ page, api }) => {
    await api.loadSample();
    const shell = new BookShell(page);
    await page.goto('./#/');

    for (const { name, ready } of ROUTES.filter((route) => !route.chapter)) {
        await shell.goTo(name);
        await expect(ready(page).first()).toBeVisible();
        await shell.verifyCurrentChapter(name);
    }
});

// Test Description: navigating directly to each chapter hash opens the book straight to that chapter.
for (const route of ROUTES) {
    test(`direct hash opens ${route.name}`, { tag: '@regression' }, async ({ page, api }) => {
        await api.loadSample();
        const shell = new BookShell(page);
        await page.goto(route.path);

        await expect(shell.selectors.closedCoverFront).toBeHidden();
        await expect(route.ready(page).first()).toBeVisible();
        await shell.verifyCurrentChapter(route.chapter ?? route.name);
        await expect(page).toHaveTitle(`${route.name} · Daybook`);
    });
}

// Test Description: an address without a page leads to Today.
test('unknown routes redirect to Today', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const shell = new BookShell(page);
    await page.goto('./#/does-not-exist');

    await expect(page).toHaveURL(/#\/$/);
    await shell.verifyCurrentChapter('Today');
});

// Test Description: the chapter tabs work with Tab and Enter from the keyboard alone.
test('chapter tabs work from the keyboard', { tag: '@regression' }, async ({ page, api, browserName }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- Safari omits buttons/links from Tab order by default
    test.skip(browserName === 'webkit', 'Safari leaves controls out of the Tab order unless enabled');
    await api.loadSample();
    const shell = new BookShell(page);
    await page.goto('./#/');

    await tabTo(page, shell.chapterTab('Notes'));
    await page.keyboard.press('Enter');

    await shell.verifyCurrentChapter('Notes');
    await expect(page).toHaveURL(/#\/notes$/);
});

// Test Description: corner peel buttons turn forward and backward through the chapters.
test('corner peels turn pages forward and backward', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const shell = new BookShell(page);
    await page.goto('./#/');

    await shell.selectors.peelNext.click();
    await shell.verifyCurrentChapter('Dashboard');

    await shell.selectors.peelPrev.click();
    await shell.verifyCurrentChapter('Today');
});

// Test Description: the tabs of a closed book are under its cover, so the keyboard passes them by.
test('tabs under the closed cover cannot take the focus', { tag: '@regression' }, async ({ page }) => {
    const book = new BookShell(page);
    // Only the book of a computer has these tabs.
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('./');
    await expect(book.selectors.closedCoverFront).toBeVisible();

    await book.selectors.pcTab('money').focus();
    await expect(book.selectors.pcTab('money')).not.toBeFocused();
});

// Test Description: the closed book and its ribbon fit the window. With a scrollbar the book would move when it opens.
test('the closed book needs no scrollbar', { tag: '@regression' }, async ({ page }) => {
    const { closedCoverFront, closedRibbon } = new BookShell(page).selectors;
    const overflow = () => page.evaluate(() => document.body.scrollHeight - window.innerHeight);
    await page.setViewportSize({ width: 1440, height: 813 });
    await page.goto('./');
    await expect(closedCoverFront).toBeVisible();
    expect(await overflow()).toBeLessThanOrEqual(0);

    await closedRibbon.hover();

    expect(await overflow()).toBeLessThanOrEqual(0);
});

// Test Description: the page under the cover is the one that shows once the book is open, down to its buttons.
test('nothing on the page moves when the cover has opened', { tag: '@regression' }, async ({ page }) => {
    const { closedCoverFront, openJournalBtn, themeToggle } = new BookShell(page).selectors;
    const leftOf = async (text: Locator) => (await text.boundingBox())!.x;
    await page.setViewportSize({ width: 1440, height: 813 });
    await page.goto('./');
    await expect(closedCoverFront).toBeVisible();
    const before = await leftOf(page.locator('#pc-closed-under').getByText('Forest', { exact: true }));

    await openJournalBtn.click();
    await expect(closedCoverFront).toBeHidden();

    expect(Math.abs((await leftOf(themeToggle.getByText('Forest', { exact: true }))) - before)).toBeLessThan(1);
});

// Test Description: spine bookmark ribbon places a bookmark and reopening from the closed cover returns to it.
test('bookmark ribbon reopens the bookmarked chapter', { tag: '@regression' }, async ({ page, api }, testInfo) => {
    // eslint-disable-next-line playwright/no-skipped-test -- spine silk ribbon is a desktop hardcover control
    test.skip(testInfo.project.name === 'phone', 'spine ribbon is desktop hardcover only');
    await api.loadSample();
    const shell = new BookShell(page);
    await page.goto('./#/notes');

    await shell.selectors.spineRibbon.click();
    await expect(shell.selectors.spineRibbon).toHaveAttribute('aria-label', /Bookmarked on Notes/);

    await shell.selectors.closeFrontStrip.click();
    await expect(shell.selectors.closedCoverFront).toBeVisible();

    await shell.selectors.closedRibbon.click();
    await shell.verifyCurrentChapter('Notes');
    await expect(page).toHaveURL(/#\/notes$/);
});

// Test Description: with reduced motion asked for, nothing slides or fades.
test('nothing moves when reduced motion is asked for', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const shell = new BookShell(page);
    await page.goto('./#/');

    await expect(shell.chapterTab('Money')).toHaveCSS('transition-property', 'none');
    await expect(shell.selectors.themeToggle).toHaveCSS('transition-property', 'none');
});
