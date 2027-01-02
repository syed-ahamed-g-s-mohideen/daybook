import { BookMotion } from '@pw/pages/bookMotion/bookMotion';
import { expect, test } from '@pw/fixtures/test';

// The diary of a computer as a person uses it: opened, marked and closed with the mouse, by every part that can be held.
test.beforeEach(({ api }) => api.loadSample());

// Test Description: the front cover opens by hand, and falls shut when it is let go early.
test('the front cover is pulled open', { tag: '@smoke' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { closedCoverFront } = book.selectors;
    await book.open('./', closedCoverFront);
    const { width } = (await closedCoverFront.boundingBox())!;

    await book.move({ pull: { handle: closedCoverFront, right: -0.06 * width, down: 0 }, release: true });
    await book.checkBook({ cover: { front: true } });

    await book.move({ pull: { handle: closedCoverFront, right: -0.4 * width, down: 0 }, release: true });
    await book.checkBook({ cover: { front: false }, pages: 'p. 1-2 of 58' });
    await book.checkChapter('Today');
});

// Test Description: a marked diary is closed by hand from its front edge, and its bookmark opens it at the same page.
test('the diary closes by hand and its bookmark opens it again', { tag: '@smoke' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { closedRibbon, closeFrontStrip, spineRibbon } = book.selectors;
    await book.open('./#/schedule', book.parts.spread);
    await spineRibbon.click();
    await book.move();
    const { width } = (await book.parts.spread.boundingBox())!;

    await book.move({ pull: { handle: closeFrontStrip, right: 0.05 * width, down: 0 }, release: true });
    await book.checkChapter('Schedule');

    await book.move({ pull: { handle: closeFrontStrip, right: 0.3 * width, down: 0 }, release: true });
    await book.checkBook({ cover: { front: true } });

    await book.move({ pull: { handle: closedRibbon, right: 0, down: 40 }, release: true });
    await book.checkChapter('Schedule');
    await book.checkBook({ bookmark: 'Schedule', hangs: 'laid' });
});

// Test Description: the last page is followed by the back cover, which opens on the last page again.
test('the back cover closes and opens by hand', { tag: '@smoke' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { closeBackStrip, closedCoverBack } = book.selectors;
    await book.open('./#/journal', book.parts.spread);
    const { width } = (await book.parts.spread.boundingBox())!;

    await book.move({ pull: { handle: closeBackStrip, right: -0.3 * width, down: 0 }, release: true });
    await expect(closedCoverBack).toBeVisible();

    const cover = (await closedCoverBack.boundingBox())!;
    await book.move({ pull: { handle: closedCoverBack, right: 0.06 * cover.width, down: 0 }, release: true });
    await expect(closedCoverBack).toBeVisible();

    await book.move({ pull: { handle: closedCoverBack, right: 0.4 * cover.width, down: 0 }, release: true });
    await expect(closedCoverBack).toBeHidden();
    await book.checkBook({ pages: 'p. 57-58 of 58' });
});

// Test Description: past the first and the last page the corners pull the covers over, and only when pulled far enough.
test('the outer corners pull the covers shut', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { closedCoverFront, closedCoverBack, peelPrev, peelNext } = book.selectors;
    await book.open('./#/', book.parts.spread);
    await book.checkBook({ pages: 'p. 1-2 of 58' });
    const { width } = (await book.parts.spread.boundingBox())!;

    await book.move({ pull: { handle: peelPrev, right: 0.05 * width, down: 0 }, release: true });
    await book.checkBook({ pages: 'p. 1-2 of 58' });
    await book.move({ pull: { handle: peelPrev, right: 0.3 * width, down: 0 }, release: true });
    await expect(closedCoverFront).toBeVisible();

    await book.selectors.openJournalBtn.click();
    await book.move();
    // The back cover opens on the last page.
    await book.selectors.closeBackStrip.click();
    await book.move();
    await book.selectors.reopenJournalBtn.click();
    await book.move();
    await book.checkBook({ pages: 'p. 57-58 of 58' });
    await book.move({ pull: { handle: peelNext, right: -0.3 * width, down: 0 }, release: true });
    await expect(closedCoverBack).toBeVisible();
});
