import { BookMotion } from '@pw/pages/bookMotion/bookMotion';
import { expect, test } from '@pw/fixtures/test';

// The book for a reader whose device asks for less motion: the same hand opens, turns and shuts it, and nothing swings.
const PHONE = { width: 390, height: 664 };

test.beforeEach(async ({ api, page }) => {
    await api.loadSample();
    await page.emulateMedia({ reducedMotion: 'reduce' });
});

// Test Description: on a computer every press takes effect at once, and a pull that would move the paper moves nothing.
test('the diary opens, turns and shuts at once with less motion', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { closedCoverFront, closedCoverBack, closedRibbon, closeFrontStrip, closeBackStrip, peelNext, peelPrev } =
        book.selectors;
    await book.open('./', closedCoverFront);
    await expect(book.parts.rehearsal).toHaveCount(0);

    await book.selectors.openJournalBtn.click();
    await book.checkBook({ pages: 'p. 1-2 of 58' });
    const { width } = (await book.parts.spread.boundingBox())!;

    await book.move({ pull: { handle: peelNext, right: -0.4 * width, down: 0 } });
    await expect(book.parts.turningLeaves).toHaveCount(0);
    await book.move({ release: true });
    await book.checkBook({ pages: 'p. 1-2 of 58' });
    await peelNext.click();
    await expect(book.parts.turningLeaves).toHaveCount(0);
    await book.checkBook({ pages: 'p. 3-4 of 58' });
    await peelPrev.click();
    await book.checkBook({ pages: 'p. 1-2 of 58' });
    await book.selectors.pcTab('Notes').click();
    await book.checkChapter('Notes');

    await book.move({ pull: { handle: closeFrontStrip, right: 0.3 * width, down: 0 } });
    await expect(book.parts.swingingCover).toHaveCount(0);
    await book.move({ release: true });
    await book.checkChapter('Notes');
    await book.selectors.spineRibbon.click();
    await closeFrontStrip.click();
    await expect(closedCoverFront).toBeVisible();
    await closedRibbon.click();
    await book.checkChapter('Notes');

    await closeBackStrip.click();
    await expect(closedCoverBack).toBeVisible();
    await book.selectors.reopenJournalBtn.click();
    await book.checkBook({ pages: 'p. 57-58 of 58' });
});

// Test Description: a cover is not pulled along, and opens once the hand lets go of it, as at a click.
test('a pulled cover opens without a swing with less motion', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { closedCoverFront } = book.selectors;
    await book.open('./', closedCoverFront);
    const { width } = (await closedCoverFront.boundingBox())!;

    await book.move({ pull: { handle: closedCoverFront, right: -0.3 * width, down: 0 } });
    await expect(closedCoverFront).toBeVisible();
    await book.move({ release: true });

    await book.checkBook({ cover: { front: false }, pages: 'p. 1-2 of 58' });
});

// Test Description: the notebook of a phone does the same, on both of its sides.
test('the notebook opens, turns and shuts at once with less motion', { tag: '@regression' }, async ({ page }) => {
    await page.setViewportSize(PHONE);
    const book = new BookMotion(page);
    const { closedCoverFront, closedCoverBack, padFlip, padBackBanner, padBringFront, peelNext, peelPrev } =
        book.selectors;
    const number = page.getByTestId('page-number');
    await book.open('./', closedCoverFront);

    await book.move({ pull: { handle: closedCoverFront, right: 0, down: -200 } });
    await expect(closedCoverFront).toBeVisible();
    await book.move({ release: true });
    await expect(number).toContainText('p. 1 of');

    await book.move({ pull: { handle: peelNext, right: 0, down: -200 }, release: true });
    await expect(number).toContainText('p. 1 of');
    await peelNext.click();
    await expect(book.parts.turningLeaves).toHaveCount(0);
    await expect(number).toContainText('p. 2 of');
    await peelPrev.click();
    await expect(number).toContainText('p. 1 of');
    await peelPrev.click();
    await expect(closedCoverFront).toBeVisible();
    await book.selectors.openJournalBtn.click();

    await book.selectors.padTab('Journal').click();
    await book.checkChapter('Journal');
    await book.move({ pull: { handle: padFlip, right: -200, down: 0 }, release: true });
    await expect(padBackBanner).toBeHidden();
    await padFlip.click();
    await expect(padBackBanner).toContainText('Money');
    await book.selectors.padBackNext.click();
    await expect(padBackBanner).toContainText('2 of');
    await padBringFront.click();
    await book.checkChapter('Money');

    await book.selectors.padTab('Journal').click();
    await book.checkChapter('Journal');
    const [, at, pages] = /p\. (\d+) of (\d+)/.exec(await number.innerText())!.map(Number);
    for (let next = at + 1; next <= pages; next += 1) {
        await peelNext.click();
        await expect(number).toHaveText(`p. ${next} of ${pages}`);
    }
    await peelNext.click();
    await expect(closedCoverBack).toBeVisible();
});

// Test Description: the setting can change while a page is in the hand; the page then lands as soon as it is let go.
test('a held page lands at once when less motion is asked for meanwhile', { tag: '@regression' }, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const book = new BookMotion(page);
    const { closedCoverFront, closeFrontStrip, peelNext } = book.selectors;
    await book.open('./#/schedule', book.parts.spread);
    const before = await book.selectors.spreadNumber.innerText();
    const { width } = (await book.parts.spread.boundingBox())!;

    await book.move({ pull: { handle: peelNext, right: -0.6 * width, down: 0 } });
    await expect(book.parts.turningLeaves).toHaveCount(1);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await book.move({ release: true, wait: 0 });
    await expect(book.parts.turningLeaves).toHaveCount(0);
    await expect(book.selectors.spreadNumber).not.toHaveText(before);

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await book.move({ pull: { handle: closeFrontStrip, right: 0.3 * width, down: 0 } });
    await expect(book.parts.swingingCover).toHaveCount(1);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await book.move({ release: true, wait: 0 });
    await expect(closedCoverFront).toBeVisible();
});

// Test Description: the same on the notebook, for a page and for the whole notebook half turned over.
test('a held notebook page lands at once too', { tag: '@regression' }, async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const book = new BookMotion(page);
    const { padFlip, padBringFront, peelNext } = book.selectors;
    const number = page.getByTestId('page-number');
    await book.open('./#/', book.parts.padPage);
    await expect(number).toContainText('p. 1 of');

    await book.move({ pull: { handle: peelNext, right: 0, down: -0.5 * PHONE.height } });
    await expect(book.parts.turningLeaves).toHaveCount(1);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await book.move({ release: true, wait: 0 });
    await expect(book.parts.turningLeaves).toHaveCount(0);
    await expect(number).toContainText('p. 2 of');

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await book.selectors.padTab('Notes').click();
    await book.move();
    await book.move({ pull: { handle: padFlip, right: -200, down: 0 } });
    await expect(book.parts.otherSide).toContainText('Turned page on back');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await book.move({ release: true, wait: 0 });
    await expect(padBringFront).toBeVisible();
});

// Test Description: a cover that is pulled right off the book lets go of the hand, and opens by itself.
test('a cover pulled past the edge of the book opens by itself', { tag: '@regression' }, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const book = new BookMotion(page);
    const { closedCoverFront } = book.selectors;
    await book.open('./', closedCoverFront);
    const { height } = (await closedCoverFront.boundingBox())!;

    // Sideways far enough to open, then off the lower edge, with the button still down.
    await book.move({ pull: { handle: closedCoverFront, right: -300, down: 0.5 * height + 60 } });
    await book.move();

    await book.checkBook({ cover: { front: false }, pages: 'p. 1-2 of 58' });
    await book.move({ release: true });
    await book.checkBook({ pages: 'p. 1-2 of 58' });
});

// Test Description: the other buttons of the mouse belong to the browser, and move no part of the book.
test('the right button of the mouse moves no paper', { tag: '@regression' }, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const book = new BookMotion(page);
    const { closedCoverFront, closeFrontStrip, peelNext, spineRibbon } = book.selectors;
    /**
     * Pulls something with the right button.
     * @param name - What is pulled.
     */
    const pullRight = async (name: typeof peelNext) => {
        const box = (await name.boundingBox())!;
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        await page.mouse.move(x, y);
        await page.mouse.down({ button: 'right' });
        await page.mouse.move(x - 200, y, { steps: 4 });
        await page.mouse.up({ button: 'right' });
        await book.move();
    };
    await book.open('./', closedCoverFront);

    await pullRight(closedCoverFront);
    await book.checkBook({ cover: { front: true } });
    await book.selectors.openJournalBtn.click();
    await book.move();
    for (const part of [peelNext, closeFrontStrip, spineRibbon]) await pullRight(part);

    await book.checkBook({ pages: 'p. 1-2 of 58' });
});
