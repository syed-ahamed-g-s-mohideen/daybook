import type { Locator } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import { NotesPage } from '@pw/pages/notesPage/notesPage';
import { RecurringPage } from '@pw/pages/recurringPage/recurringPage';
import { tabTo } from '@pw/utils/keyboard';
import { ROUTES } from '@pw/utils/routes';
import { expect, test } from '@pw/fixtures/test';
import { SAMPLE } from '../../sample';

// Test Description: Open Journal opens Today.
test('closed cover opens the journal on Today', { tag: '@smoke' }, async ({ page, api }) => {
    await api.loadSample();
    const shell = new BookShell(page);
    await page.goto('./');

    await shell.checkBook({ cover: { front: true } });
    await shell.turnBook({ open: 'front' });

    await shell.checkBook({ cover: { front: false } });
    await expect(page).toHaveURL(/#\/$/);
    await shell.checkChapter('Today');
});

// Test Description: every chapter tab marks the current page.
test('the chapter tabs reach all six chapters', { tag: '@smoke' }, async ({ page, api }) => {
    await api.loadSample();
    const shell = new BookShell(page);
    await page.goto('./#/');

    for (const { name, ready } of ROUTES.filter((route) => !route.chapter)) {
        await shell.goTo(name);
        await shell.reveal(ready(page));
        await expect(ready(page).first()).toBeVisible();
        await shell.checkChapter(name);
    }
});

// Test Description: each hash opens its chapter.
for (const route of ROUTES) {
    test(`direct hash opens ${route.name}`, { tag: '@regression' }, async ({ page, api }) => {
        await api.loadSample();
        const shell = new BookShell(page);
        await page.goto(route.path);

        await shell.checkBook({ cover: { front: false } });
        await shell.reveal(route.ready(page));
        await expect(route.ready(page).first()).toBeVisible();
        await shell.checkChapter(route.chapter ?? route.name);
        await expect(page).toHaveTitle(`${route.name} · Daybook`);
    });
}

// Test Description: an address without a page leads to Today.
test('unknown routes redirect to Today', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const shell = new BookShell(page);
    await page.goto('./#/does-not-exist');

    await expect(page).toHaveURL(/#\/$/);
    await shell.checkChapter('Today');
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

    await shell.checkChapter('Notes');
    await expect(page).toHaveURL(/#\/notes$/);
});

// The tabs that stand at the foot once the first page of Today has gone over.
const AFTER_TODAY = ['Dashboard', 'Schedule', 'Notes', 'Money', 'Journal'];

// Test Description: on the notebook of a phone, corner peels turn page by page, on into the next chapter and back.
test('corner peels turn pages forward and backward', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const shell = new BookShell(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./#/');

    await shell.turnBook({ peel: 'next' });
    await shell.checkChapter('Today');
    await shell.checkPad({ bottomTabs: AFTER_TODAY, heading: 'Today, continued' });

    await shell.turnBook({ peel: 'prev' });
    await shell.checkChapter('Today');
    await shell.checkPad({ openTab: 'Today' });

    // The page before Dashboard is the last one of Today's checklists.
    await shell.goTo('Dashboard');
    await shell.turnBook({ peel: 'prev' });
    await shell.checkChapter('Today');
    await shell.checkPad({ bottomTabs: AFTER_TODAY });
    await expect(page).toHaveURL(/#\/checklists$/);

    await shell.turnBook({ peel: 'next' });
    await shell.checkChapter('Dashboard');
    await shell.checkPad({
        openTab: 'Dashboard',
        bottomTabs: ['Dashboard', 'Schedule', 'Notes', 'Money', 'Journal'],
    });
});

// Test Description: the keyboard skips tabs under the cover.
test('tabs under the closed cover cannot take the focus', { tag: '@regression' }, async ({ page }) => {
    const book = new BookShell(page);
    // Only the book of a computer has these tabs.
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('./');
    await expect(book.selectors.closedCoverFront).toBeVisible();

    await book.selectors.pcTab('money').focus();
    await expect(book.selectors.pcTab('money')).not.toBeFocused();
});

// Test Description: the closed book fits the window.
test('the closed book needs no scrollbar', { tag: '@regression' }, async ({ page }) => {
    const { closedCoverFront, closedRibbon } = new BookShell(page).selectors;
    /**
     * Measures how far the page scrolls.
     * @returns Pixels below the window.
     */
    const overflow = () => page.evaluate(() => document.body.scrollHeight - window.innerHeight);
    await page.setViewportSize({ width: 1440, height: 813 });
    await page.goto('./');
    await expect(closedCoverFront).toBeVisible();
    expect(await overflow()).toBeLessThanOrEqual(0);

    await closedRibbon.hover();

    expect(await overflow()).toBeLessThanOrEqual(0);
});

// Test Description: the bookmark does not bring a scrollbar, which would move the book away from the pointer.
test('a hovered bookmark needs no scrollbar', { tag: '@regression' }, async ({ page }) => {
    const shell = new BookShell(page);
    const { spineRibbon } = shell.selectors;
    await page.setViewportSize({ width: 1463, height: 736 });
    /**
     * Hovers the ribbon, and measures how far the page then reaches below the window.
     * @returns Pixels, none or less when there is no scrollbar.
     */
    const overflowWhenHovered = async () => {
        await spineRibbon.hover();
        await spineRibbon.evaluate((ribbon) =>
            Promise.all(ribbon.getAnimations().map((animation) => animation.finished)),
        );
        return page.evaluate(() => document.body.scrollHeight - window.innerHeight);
    };
    await page.goto('./#/schedule');
    await shell.checkBook({ hangs: 'before' });
    expect(await overflowWhenHovered()).toBeLessThanOrEqual(0);

    await shell.turnBook({ ribbon: 'spine' });
    await shell.checkBook({ bookmark: 'Schedule', hangs: 'laid' });
    expect(await overflowWhenHovered()).toBeLessThanOrEqual(0);
});

// Test Description: what is written follows the curve of the page, also after a turn and an edit.
test('rows follow the curve of the page', { tag: '@regression' }, async ({ page, api }) => {
    // The curve belongs to the hardcover, which a phone is not wide enough to show.
    await page.setViewportSize({ width: 1280, height: 720 });
    await api.loadSample();
    const shell = new BookShell(page);
    await page.goto('./#/today');
    await shell.checkBook({ curved: 'bill-row' });

    await shell.turnBook({ spreads: 1 });
    await shell.checkBook({ curved: 'bill-row' });

    await new RecurringPage(page).configureBills({ pay: ['Gym membership'] });
    await shell.checkBook({ curved: 'bill-row' });
});

// Test Description: the ribbon marks one page, hangs towards it from every other, and reopens it from the cover.
test('the ribbon marks a page and hangs towards it', { tag: '@regression' }, async ({ page, api }) => {
    // The ribbon belongs to the hardcover, which a phone is not wide enough to show.
    await page.setViewportSize({ width: 1280, height: 720 });
    await api.loadSample();
    const shell = new BookShell(page);
    await page.goto('./#/today');
    await shell.checkBook({ hangs: 'laid' });

    await shell.turnBook({ spreads: 1 });
    await shell.checkBook({ hangs: 'before' });
    await shell.turnBook({ ribbon: 'spine' });
    await shell.checkBook({ bookmark: 'Today', hangs: 'laid' });
    await shell.turnBook({ spreads: -1 });
    await shell.checkBook({ hangs: 'after' });

    await shell.turnBook({ close: 'front' });
    await shell.turnBook({ ribbon: 'closed' });
    await shell.checkBook({ hangs: 'laid' });

    await shell.turnBook({ ribbon: 'spine' });
    await shell.checkBook({ hangs: 'loose' });
});

// Test Description: the page under the cover is the one that opens.
test('nothing on the page moves when the cover has opened', { tag: '@regression' }, async ({ page }) => {
    const { closedCoverFront, openJournalBtn, themeToggle } = new BookShell(page).selectors;
    /**
     * Finds where a text starts on its page. The shut book lies in the middle of the desk, so only the place on the
     * page can be compared.
     * @param text - The element.
     * @param paper - The page that holds it.
     * @returns The distance between their left edges in pixels.
     */
    const placeOn = async (text: Locator, paper: string) =>
        (await text.boundingBox())!.x - (await page.locator(paper).boundingBox())!.x;
    await page.setViewportSize({ width: 1440, height: 813 });
    await page.goto('./');
    await expect(closedCoverFront).toBeVisible();
    const under = page.locator('#pc-closed-under').getByText('Forest', { exact: true });
    const before = await placeOn(under, '#pc-closed-under');

    await openJournalBtn.click();
    await expect(closedCoverFront).toBeHidden();

    const after = await placeOn(themeToggle.getByText('Forest', { exact: true }), '#pc-right');
    expect(Math.abs(after - before)).toBeLessThan(1);
});

// Test Description: the ribbon bookmarks a place to return to.
test('bookmark ribbon reopens the bookmarked chapter', { tag: '@regression' }, async ({ page, api }, testInfo) => {
    // eslint-disable-next-line playwright/no-skipped-test -- spine silk ribbon is a desktop hardcover control
    test.skip(testInfo.project.name === 'phone', 'spine ribbon is desktop hardcover only');
    await api.loadSample();
    const shell = new BookShell(page);
    await page.goto('./#/notes');

    await shell.turnBook({ ribbon: 'spine' });
    await shell.checkBook({ bookmark: 'Notes' });

    await shell.turnBook({ close: 'front' });
    await shell.checkBook({ cover: { front: true } });

    await shell.turnBook({ ribbon: 'closed' });
    await shell.checkChapter('Notes');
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

// Test Description: the tabs at the foot of the open book turn to each part of a chapter and mark the open one.
test('the tabs of a chapter reach all its parts', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const shell = new BookShell(page);
    await page.goto('./#/money');

    for (const [part, address] of [
        ['Month', /#\/money\/month$/],
        ['Recurring', /#\/money\/recurring$/],
        ['Accounts', /#\/money\/accounts$/],
        ['Ledger', /#\/money$/],
    ] as const) {
        const tab = shell.selectors.sectionTab(part);

        await tab.click();
        await expect(page).toHaveURL(address);
        await expect(tab).toHaveAttribute('aria-current', 'page');
        await expect(tab).toBeInViewport();
    }
});

// Test Description: at the height a phone's browser shows, the foot of the notebook is on the screen.
test('the notebook fits what a phone browser shows', { tag: '@regression' }, async ({ page, api }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await api.loadSample();
    const shell = new BookShell(page);
    await page.goto('./');
    await shell.turnBook({ open: 'front' });

    await expect(page.locator('[data-test="peel-next"]')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('[data-test="pad-tab-journal"]')).toBeInViewport({ ratio: 1 });
});

for (const { name, width, height } of [
    { name: 'a small phone', width: 360, height: 560 },
    { name: 'a tablet', width: 768, height: 954 },
]) {
    // Test Description: from the first page to the inside of the back cover there is nothing to scroll.
    test(`every page of the notebook lies still on ${name}`, { tag: '@regression' }, async ({ page, api }) => {
        await page.setViewportSize({ width, height });
        await api.loadSample();
        const shell = new BookShell(page);
        await shell.visit('/');
        await expect(shell.selectors.loadingList).toHaveCount(0);
        const number = page.getByTestId('page-number');
        const pages = Number(/of (\d+)/.exec(await number.innerText())![1]);

        expect(pages).toBeGreaterThan(20);
        for (let open = 1; open <= pages; open += 1) {
            await expect(number).toHaveText(`p. ${open} of ${pages}`);
            await shell.checkStill();
            await shell.turnBook({ peel: 'next' });
        }
        await expect(shell.selectors.closedCoverBack).toBeVisible();
        await shell.checkStill();
    });
}

// Test Description: the tails of g and y hang below a line and a slanted last letter leans past it; neither is cut.
test('handwritten titles keep their tails and last letters', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const notes = new NotesPage(page);
    await notes.visit('/notes');
    const title = page.getByRole('heading', { name: SAMPLE.note }).first();
    await notes.reveal(title);
    /**
     * Checks that nothing of a title is cut off.
     * @param heading - The title.
     */
    const checkWhole = async (heading: Locator) => {
        await expect(heading).toHaveCSS('overflow-y', 'visible');
        await expect(heading).not.toHaveCSS('padding-right', '0px');
    };

    await checkWhole(title);
    const add = page.getByTestId('open-note-modal');
    await notes.reveal(add);
    await add.first().click();
    await checkWhole(page.getByRole('dialog').getByRole('heading').first());
});
