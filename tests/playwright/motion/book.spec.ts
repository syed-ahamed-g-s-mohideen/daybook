import { BookMotion } from '@pw/pages/bookMotion/bookMotion';
import { ROUTES } from '@pw/utils/routes';
import { expect, test } from '@pw/fixtures/test';

const readyOn = (name: string) => ROUTES.find((route) => route.name === name)!;

test.beforeEach(({ api }) => api.loadSample());

// Test Description: a page pulled past the limit turns; short of it, it falls back and the address stays.
test('a page turns only when it is pulled far enough', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Schedule');
    await book.open(path, ready(page));
    const { width } = (await book.parts.spread.boundingBox())!;

    await book.drag(book.selectors.peelNext, -0.12 * width, 0);
    await book.verifyCurrentChapter('Schedule');
    await expect(page).toHaveURL(/#\/schedule$/);

    await book.drag(book.selectors.peelNext, -0.2 * width, 0);
    await book.verifyCurrentChapter('Notes');
    await expect(page).toHaveURL(/#\/notes$/);

    await book.drag(book.selectors.peelPrev, 0.2 * width, 0);
    await book.verifyCurrentChapter('Schedule');
    await expect(page).toHaveURL(/#\/schedule$/);
});

// Test Description: a tab far down the book turns every page between, and one press of Back returns to where it was.
test('one press of Back undoes a turn over many pages', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Today');
    await book.open(path, ready(page));
    const steps = await page.evaluate(() => window.history.length);

    await book.chapterTab('Money').click();
    await book.run(3000);
    await book.verifyCurrentChapter('Money');
    expect(await page.evaluate(() => window.history.length)).toBe(steps + 1);

    await page.goBack();
    await book.verifyCurrentChapter('Today');
});

// Test Description: the front cover follows a pull of its edge, and shows the journal's name as it was typed.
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

    await book.pull(book.selectors.closeFrontStrip, 0.4 * width, 0);
    await expect(book.parts.swingingCover).toContainText(name);

    await book.letGo();
    await expect(book.selectors.closedCoverFront).toBeVisible();
    await expect(book.selectors.closedCoverFront).toContainText(name);
});

// Test Description: with the keyboard alone, closing the book leaves the focus on the button that opens it again.
test('the keyboard focus stays in the book', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Today');
    await book.open(path, ready(page));

    await book.selectors.peelPrev.press('Enter');
    await book.run();
    await expect(book.selectors.openJournalBtn).toBeFocused();

    await page.keyboard.press('Enter');
    await book.run();
    await book.verifyCurrentChapter('Today');
    await expect(book.chapterTab('Today')).toBeFocused();
});

// Test Description: on a large screen the book is as tall as the window, apart from the desk around it.
test('the book fills the height of the screen', { tag: '@regression' }, async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Today');
    await book.open(path, ready(page));

    const { y, height } = (await book.parts.spread.boundingBox())!;
    expect(height).toBeGreaterThan(1000);
    expect(y + height).toBeLessThan(1080);
});
