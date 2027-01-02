import { BookMotion } from '@pw/pages/bookMotion/bookMotion';
import { ROUTES } from '@pw/utils/routes';
import { expect, test } from '@pw/fixtures/test';

/**
 * Finds the route of a page, which tells when the page is ready.
 * @param name - Name of the route.
 * @returns The route.
 */
const readyOn = (name: string) => ROUTES.find((route) => route.name === name)!;

test.beforeEach(({ api }) => api.loadSample());

// Test Description: a pull turns one spread, and only past the limit.
test('a page turns only when it is pulled far enough', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Schedule');
    await book.open(path, ready(page));
    const { width } = (await book.parts.spread.boundingBox())!;

    await book.move({ pull: { handle: book.selectors.peelNext, right: -0.12 * width, down: 0 }, release: true });
    await book.checkChapter('Schedule');
    await book.checkBook({ pages: 'p. 23-24 of 58' });
    await expect(page).toHaveURL(/#\/schedule$/);

    await book.move({ pull: { handle: book.selectors.peelNext, right: -0.2 * width, down: 0 }, release: true });
    await book.checkChapter('Schedule');
    await book.checkBook({ pages: 'p. 25-26 of 58' });

    await book.move({ pull: { handle: book.selectors.peelPrev, right: 0.2 * width, down: 0 }, release: true });
    await book.checkBook({ pages: 'p. 23-24 of 58' });

    await book.move({ pull: { handle: book.selectors.peelPrev, right: 0.2 * width, down: 0 }, release: true });
    await book.checkChapter('Dashboard');
    await book.checkBook({ pages: 'p. 21-22 of 58' });
    await expect(page).toHaveURL(/#\/dashboard$/);
});

// Test Description: while a page is up, the bookmark of the marked page leaves the spine and hangs at a side.
test('the bookmark stays out of the middle of a turning page', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Schedule');
    await book.open(path, ready(page));
    const { width } = (await book.parts.spread.boundingBox())!;
    await book.selectors.spineRibbon.click();
    await book.move();

    await book.move({ pull: { handle: book.selectors.peelNext, right: -0.5 * width, down: 0 } });

    const [laid, tail] = [
        book.parts.turningRibbons.and(page.locator('[data-place="laid"]')),
        book.parts.turningRibbons.and(page.locator('[data-place="before"]')),
    ];
    await expect(laid).toHaveCSS('opacity', '0');
    await expect(tail).toHaveCSS('opacity', '1');
    await expect(tail).toHaveAttribute('style', /left: 48%/);
    await book.move({ release: true });
    await book.checkBook({ hangs: 'before' });
});

// Test Description: a bookmark that marks no page hangs in the middle, so it is out of sight while a page is up.
test('a loose bookmark is not seen across a page held halfway', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Schedule');
    await book.open(path, ready(page));
    // A click marks the open page, and another takes the mark away.
    for (let click = 0; click < 2; click += 1) {
        await book.selectors.spineRibbon.click();
        await book.move();
    }
    const { width } = (await book.parts.spread.boundingBox())!;

    await book.move({ pull: { handle: book.selectors.peelNext, right: -0.5 * width, down: 0 } });

    await expect(book.parts.turningRibbons).toHaveCSS('opacity', /^0(\.[0-2]\d*)?$/);
    await book.move({ release: true });
    await book.checkBook({ hangs: 'loose' });
});

// Test Description: turning back from the marked page, the bookmark goes to the side of the later pages.
test('the bookmark goes to the other side when a page is turned back', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Schedule');
    await book.open(path, ready(page));
    const { width } = (await book.parts.spread.boundingBox())!;
    await book.selectors.spineRibbon.click();
    await book.move();

    await book.move({ pull: { handle: book.selectors.peelPrev, right: 0.5 * width, down: 0 } });

    const tail = book.parts.turningRibbons.and(page.locator('[data-place="after"]'));
    await expect(tail).toHaveAttribute('style', /left: 52%/);
    await expect(tail).toHaveCSS('opacity', '1');
    await book.move({ release: true });
    await book.checkBook({ hangs: 'after' });
});

// Test Description: taking hold of a page lifts that page and nothing else: not the fold, not the other page.
test('taking hold of a page leaves the rest of the book as it was', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Schedule');
    await book.open(path, ready(page));

    await book.checkSteadyUnderHold();
});

// Test Description: a ribbon that hangs from the foot is pulled up, and one that rests at the head is pulled down.
test('pulling the bookmark marks the open page', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Schedule');
    await book.open(path, ready(page));
    const { spineRibbon } = book.selectors;

    await book.move({ pull: { handle: spineRibbon, right: 0, down: -120 }, release: true });
    await book.checkBook({ bookmark: 'Schedule', hangs: 'laid' });

    await spineRibbon.click();
    await book.move();
    await book.checkBook({ hangs: 'loose' });
    const spread = (await book.parts.spread.boundingBox())!;
    expect((await spineRibbon.boundingBox())!.y).toBeCloseTo(spread.y, 0);

    await book.move({ pull: { handle: spineRibbon, right: 0, down: 120 }, release: true });
    await book.checkBook({ bookmark: 'Schedule', hangs: 'laid' });
});

// Test Description: a far tab turns five leaves at most, with the tabs of the chapters that are passed.
test('a far turn takes a few leaves and their tabs', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Today');
    await book.open(path, ready(page));

    await book.chapterTab('Money').click();
    await book.move({ wait: 100 });

    await book.checkTurn({ leaves: 5, tabs: ['Today', 'Dashboard', 'Schedule', 'Notes'] });
});

// Test Description: only the leaf of a chapter's first page has a tab; the leaves within a long list have none.
test('a leaf within a long list has no tab', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Schedule');
    await book.open(path, ready(page));

    await book.turnBook({ peel: 'next' });
    await book.move({ wait: 100 });
    await book.checkTurn({ leaves: 1, tabs: ['Schedule'] });
    await book.move();

    await book.turnBook({ peel: 'next' });
    await book.move({ wait: 100 });
    await book.checkTurn({ leaves: 1, tabs: [] });
});

// Test Description: a far tab turns every page; Back returns.
test('one press of Back undoes a turn over many pages', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Today');
    await book.open(path, ready(page));
    const steps = await page.evaluate(() => window.history.length);

    await book.chapterTab('Money').click();
    await book.move({ wait: 3000 });
    await book.checkChapter('Money');
    expect(await page.evaluate(() => window.history.length)).toBe(steps + 1);

    await page.goBack();
    await book.checkChapter('Today');
});

// Test Description: a pull of the cover's edge closes the book.
test('the closing cover shows the name as it was typed', { tag: '@regression' }, async ({ page, workspace }) => {
    const name = '<b>Plans</b> & <i>ideas</i>';
    const book = new BookMotion(page);
    await page.addInitScript(
        ([key, saved]) => window.localStorage.setItem(key, saved),
        ['daybook:profiles', JSON.stringify([{ id: workspace, name, icon: '📔' }])],
    );
    const { path, ready } = readyOn('Notes');
    await book.open(path, ready(page));
    const { width } = (await book.parts.spread.boundingBox())!;

    await book.move({ pull: { handle: book.selectors.closeFrontStrip, right: 0.4 * width, down: 0 } });
    await expect(book.parts.swingingCover).toContainText(name);

    await book.move({ release: true });
    await expect(book.selectors.closedCoverFront).toBeVisible();
    await expect(book.selectors.closedCoverFront).toContainText(name);
});

// Test Description: closing by keyboard keeps the focus.
test('the keyboard focus stays in the book', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Today');
    await book.open(path, ready(page));

    await book.selectors.peelPrev.press('Enter');
    await book.move();
    await expect(book.selectors.openJournalBtn).toBeFocused();

    await page.keyboard.press('Enter');
    await book.move();
    await book.checkChapter('Today');
    await expect(book.chapterTab('Today')).toBeFocused();
});

// Test Description: a large screen's book fills the window height.
test('the book fills the height of the screen', { tag: '@regression' }, async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Today');
    await book.open(path, ready(page));

    const { y, height } = (await book.parts.spread.boundingBox())!;
    expect(height).toBeGreaterThan(1000);
    expect(y + height).toBeLessThan(1080);
});

// Test Description: a part tab at the foot is pulled like a chapter tab, and crosses to the left page once passed.
test('pulling a tab at the foot turns to that part', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Money');
    await book.open(path, ready(page));
    const { width } = (await book.parts.spread.boundingBox())!;
    const passed = page.locator('[data-side="left"]').and(book.selectors.sectionTab('Ledger'));
    await expect(passed).toHaveCount(0);

    await book.move({
        pull: { handle: book.selectors.sectionTab('Recurring'), right: -0.5 * width, down: 0 },
        release: true,
    });

    await expect(page).toHaveURL(/#\/money\/recurring$/);
    await expect(passed).toBeVisible();
    await expect(book.selectors.sectionTab('Recurring')).toHaveAttribute('aria-current', 'page');
});

// Test Description: a shut book opens a copy of itself unseen while it rests, which a key press takes away.
test('the shut book rehearses its cover until it is used', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    await book.open('./', book.selectors.closedCoverFront);
    await expect(book.parts.rehearsal).toBeAttached();

    await page.keyboard.press('Shift');

    await expect(book.parts.rehearsal).toHaveCount(0);
    await expect(book.selectors.closedCoverFront).toBeVisible();
});

// Test Description: the copy a shut book opens unseen goes by itself once the cover has been through every stop.
test('the rehearsal of a book left alone ends by itself', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    await book.open('./', book.selectors.closedCoverFront);
    await expect(book.parts.rehearsal).toBeAttached();

    await book.move({ wait: 10_000 });
    await expect(book.parts.rehearsal).toHaveCount(0);
    await expect(book.selectors.closedCoverFront).toBeVisible();
});
