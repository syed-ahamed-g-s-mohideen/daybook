import { BookMotion } from '@pw/pages/bookMotion/bookMotion';
import { expect, test } from '@pw/fixtures/test';

// Pulls that end in another way than most: past the edge of the book, or cut short by something else that is pressed.
const PHONE = { width: 390, height: 664 };

test.use({ hasTouch: true });

test.beforeEach(({ api }) => api.loadSample());

// Test Description: a page that is pulled off the book lets go of the hand, and turns without waiting for the button.
test('a page pulled past the edge of the book turns by itself', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    await book.open('./#/', book.parts.spread);
    await book.checkBook({ pages: 'p. 1-2 of 58' });
    const { height } = (await book.parts.spread.boundingBox())!;

    await book.move({ pull: { handle: book.selectors.peelNext, right: -700, down: 0.2 * height } });
    await book.move();

    await book.checkBook({ pages: 'p. 3-4 of 58' });
    await expect(book.parts.turningLeaves).toHaveCount(0);
});

// Test Description: a bookmark that lies on the page is pulled up to take it off.
test('pulling the bookmark up takes it off the page', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { spineRibbon } = book.selectors;
    await book.open('./#/schedule', book.parts.spread);
    await spineRibbon.click();
    await book.move();
    await book.checkBook({ bookmark: 'Schedule', hangs: 'laid' });

    await book.move({ pull: { handle: spineRibbon, right: 0, down: -30 }, release: true });
    await book.checkBook({ hangs: 'laid' });
    await book.move({ pull: { handle: spineRibbon, right: 0, down: -140 }, release: true });

    await book.checkBook({ hangs: 'loose' });
});

// Test Description: whoever presses a tab while the cover is still falling shut has changed their mind.
test('a tab pressed while the cover closes keeps the diary open', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { closedCoverFront, closeFrontStrip, peelPrev } = book.selectors;
    await book.open('./#/', book.parts.spread);
    const { width } = (await book.parts.spread.boundingBox())!;
    /**
     * Opens a chapter from the keyboard in the middle of a move, and checks that it is the one in sight.
     * @param chapter - Its name.
     */
    const changeMind = async (chapter: string) => {
        await expect(book.parts.swingingCover).toHaveCount(1);
        await book.selectors.pcTab(chapter).press('Enter');
        await book.move();
        await book.checkChapter(chapter);
        await expect(book.parts.swingingCover).toHaveCount(0);
        await expect(closedCoverFront).toBeHidden();
    };

    await book.move({ pull: { handle: peelPrev, right: 0.3 * width, down: 0 }, release: true, wait: 50 });
    await changeMind('Notes');
    await book.move({ pull: { handle: closeFrontStrip, right: 0.3 * width, down: 0 }, release: true, wait: 50 });
    await changeMind('Money');
    await closeFrontStrip.click();
    await book.move({ wait: 50 });
    await changeMind('Journal');
});

// Test Description: the tabs that stick out under the cover of the notebook open it at their chapter, by a pull as well.
test('a tab pulled under the shut notebook opens its chapter', { tag: '@regression' }, async ({ page }) => {
    await page.setViewportSize(PHONE);
    const book = new BookMotion(page);
    await book.open('./', book.selectors.closedCoverFront);

    await book.move({ pull: { handle: book.selectors.padTab('Notes'), right: 0, down: -60 }, release: true });

    await expect(book.selectors.closedCoverFront).toBeHidden();
    await book.checkChapter('Notes');
});

// Test Description: once the first page is back, nothing is left rolled over the rings.
test('the roll at the rings goes with the last page that is turned back', { tag: '@regression' }, async ({ page }) => {
    await page.setViewportSize(PHONE);
    const book = new BookMotion(page);
    const { peelNext, peelPrev } = book.selectors;
    const number = page.getByTestId('page-number');
    await book.open('./#/', book.parts.padPage);
    const byPull = { pull: { handle: peelPrev, right: 0, down: 0.5 * PHONE.height }, release: true };
    for (const turnBack of [{ tap: peelPrev }, byPull]) {
        await peelNext.click();
        await book.move();
        await expect(number).toContainText('p. 2 of');
        await expect(book.parts.rolledPage).toBeVisible();

        await book.move(turnBack);

        await expect(number).toContainText('p. 1 of');
        await expect(page.locator('.turned-back-page')).toHaveCount(0);
    }
});
