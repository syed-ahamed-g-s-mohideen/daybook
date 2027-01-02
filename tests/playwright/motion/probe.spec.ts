import { BookMotion } from '@pw/pages/bookMotion/bookMotion';
import { expect, test } from '@pw/fixtures/test';
test.use({ viewport: { width: 360, height: 560 }, hasTouch: true });
test.beforeEach(({ api }) => api.verifyCall('DELETE', '/api/data', 204));
test('probe', async ({ page }) => {
    const book = new BookMotion(page);
    const number = page.getByTestId('page-number');
    await book.open('./', book.selectors.closedCoverFront);
    await book.move({ tap: book.selectors.openJournalBtn });
    for (let p = 1; p < 19; p += 2) {
        await expect(number).toHaveText(`p. ${p} of 21`);
        const still = process.env.VARIANT === 'rest';
        await book.move({ pull: { handle: book.selectors.peelNext, right: 0, down: -224, isTouch: true } });
        if (still) await new Promise((r) => setTimeout(r, 300));
        await book.move({ release: true });
        await expect(number).toHaveText(`p. ${p + 1} of 21`);
        await book.move({ tap: book.selectors.peelNext });
        console.log('TAP');
    }
});
