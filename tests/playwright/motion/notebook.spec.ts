import { BookMotion } from '@pw/pages/bookMotion/bookMotion';
import { ROUTES } from '@pw/utils/routes';
import { expect, test } from '@pw/fixtures/test';

const PHONE = { width: 390, height: 844 };
/**
 * Finds the route of a page, which tells when the page is ready.
 * @param name - Name of the route.
 * @returns The route.
 */
const readyOn = (name: string) => ROUTES.find((route) => route.name === name)!;

test.use({ viewport: PHONE });

test.beforeEach(({ api }) => api.loadSample());

// Test Description: the last page pulls to the back cover.
test('the last page rolls over to the back cover', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Money');
    await book.open(path, ready(page));
    const { height } = (await book.parts.padPage.boundingBox())!;

    await book.move({ pull: { handle: book.selectors.peelNext, right: 0, down: -0.3 * height }, release: true });
    await book.checkChapter('Journal');

    await book.move({ pull: { handle: book.selectors.peelNext, right: 0, down: -0.15 * height }, release: true });
    await expect(book.selectors.closedCoverBack).toBeHidden();
    await book.checkChapter('Journal');

    await book.move({ pull: { handle: book.selectors.peelNext, right: 0, down: -0.3 * height }, release: true });
    await expect(book.selectors.closedCoverBack).toBeVisible();
});

// Test Description: Today pulled down at the top brings the front cover down on it.
test('the front cover comes down on the first page', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Today');
    await book.open(path, ready(page));
    const { height } = (await book.parts.padPage.boundingBox())!;

    await book.move({ pull: { handle: book.selectors.peelPrev, right: 0, down: 0.3 * height }, release: true });
    await expect(book.selectors.closedCoverFront).toBeVisible();
});

// Test Description: a held page keeps its scroll position.
test('a scrolled page keeps its place', { tag: '@regression' }, async ({ page, api }) => {
    const items = Array.from({ length: 40 }, (_, index) => ({ id: `i${index}`, text: `Item ${index}`, done: false }));
    await api.add('checklists', { name: 'Long list', items });
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Checklists');
    await book.open(path, ready(page));
    const { height } = (await book.parts.padPage.boundingBox())!;
    await book.parts.padPage.evaluate((element) => element.scrollTo(0, 300));

    await book.move({ pull: { handle: book.selectors.peelNext, right: 0, down: -0.15 * height } });
    await expect(book.parts.turningPage).toHaveJSProperty('scrollTop', 300);
    await book.move({ release: true });
    await expect(book.parts.padPage).toHaveJSProperty('scrollTop', 300);

    await book.move({ pull: { handle: book.selectors.peelNext, right: 0, down: -0.3 * height }, release: true });
    await book.checkChapter('Dashboard');
    await expect(book.parts.padPage).toHaveJSProperty('scrollTop', 0);
});

// Test Description: a turning notebook shows its other side.
test('the other side shows while the notebook is turned over', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Schedule');
    await book.open(path, ready(page));

    await book.move({ pull: { handle: book.selectors.padFlip, right: -200, down: 0 } });
    await expect(book.parts.otherSide).toContainText('Turned page on back');
    await expect(book.parts.otherSide).toContainText('Dashboard');
    await book.move({ release: true });
    await expect(book.selectors.padBringFront).toBeVisible();
});

// Test Description: a notebook that is turned only a little swings back to the same side.
test('a notebook let go too early stays on its side', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Schedule');
    await book.open(path, ready(page));

    await book.move({ pull: { handle: book.selectors.padFlip, right: -40, down: 0 }, release: true });

    await expect(book.selectors.padBringFront).toBeHidden();
    await book.checkChapter('Schedule');
});

// Test Description: the rolled page at the top can be pulled down from the keyboard.
test('the rolled page works from the keyboard', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Dashboard');
    await book.open(path, ready(page));

    await book.parts.rolledPage.press('Enter');
    await book.move();

    await book.checkChapter('Today');
});
