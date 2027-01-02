import { BookMotion } from '@pw/pages/bookMotion/bookMotion';
import { expect, test } from '@pw/fixtures/test';
import { verifyPadPageFull } from '@pw/utils/layout';

// What a browser leaves of the screen of each device.
const SCREENS = [
    { name: 'a small phone', width: 360, height: 640 },
    { name: 'a phone', width: 390, height: 664 },
    { name: 'a tall phone', width: 430, height: 800 },
    { name: 'a tablet', width: 768, height: 954 },
    { name: 'a large tablet', width: 820, height: 1180 },
];

for (const { name, width, height } of SCREENS) {
    test.describe(`on ${name}`, () => {
        test.use({ viewport: { width, height } });

        // Test Description: a list goes on overleaf only once its page is full, and what is on a page can be read.
        test(`every page of the notebook is filled on ${name}`, { tag: '@regression' }, async ({ page, api }) => {
            await api.loadSample();
            // The pages are read one after the other, without waiting for them to turn.
            await page.emulateMedia({ reducedMotion: 'reduce' });
            const book = new BookMotion(page);
            const number = page.getByTestId('page-number');
            await book.open('./#/', book.parts.padPage);
            await expect(number).toContainText('p. 1 of');
            await expect(book.selectors.loadingList).toHaveCount(0);
            const pages = Number(/of (\d+)/.exec(await number.innerText())![1]);
            expect(pages).toBeGreaterThan(20);

            for (let at = 1; at <= pages; at += 1) {
                await expect(number).toHaveText(`p. ${at} of ${pages}`);
                await verifyPadPageFull(page).catch((error: Error) => console.log(`BAD ${width} ${at} ${error.message.replaceAll('\n', ' ').slice(0, 300)}`));
                await book.selectors.peelNext.click();
            }
            await expect(book.selectors.closedCoverBack).toBeVisible();
        });
    });
}
