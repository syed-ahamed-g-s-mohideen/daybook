import { BookMotion } from '@pw/pages/bookMotion/bookMotion';
import { expect, test } from '@pw/fixtures/test';

// The notebook as a person uses it: with a finger, on the height that a browser leaves of a phone, from cover to cover.
const SCREENS = [
    { name: 'a phone', width: 390, height: 664 },
    { name: 'a small phone', width: 360, height: 560 },
    { name: 'a tablet', width: 768, height: 954 },
];
const PHONE = { width: 390, height: 664 };

test.use({ viewport: PHONE, hasTouch: true });

// A book without entries has every chapter, and few pages.
test.beforeEach(({ api }) => api.verifyCall('DELETE', '/api/data', 204));

for (const { name, width, height } of SCREENS) {
    test.describe(`on ${name}`, () => {
        test.use({ viewport: { width, height } });

        // Test Description: opens the notebook, reads every page, turns it over at the end and comes back to the last page.
        test(`reads to the end, turns over and comes back on ${name}`, { tag: '@smoke' }, async ({ page }) => {
            const book = new BookMotion(page);
            const { closedCoverFront, closedCoverBack, padBackBanner } = book.selectors;
            const number = page.getByTestId('page-number');
            /**
             * Pulls the foot of the page up with a finger.
             * @returns Once the page lies on the back.
             */
            const pullUp = () =>
                book.move({
                    pull: { handle: book.selectors.peelNext, right: 0, down: -0.4 * height, isTouch: true },
                    release: true,
                });
            /**
             * Taps the foot of the page.
             */
            const tapCorner = async () => {
                await book.selectors.peelNext.tap();
                await book.move();
            };
            await book.open('./', closedCoverFront);

            await book.selectors.openJournalBtn.tap();
            await book.move();
            await expect(number).toContainText('p. 1 of');
            const pages = Number(/of (\d+)/.exec(await number.innerText())![1]);
            expect(pages).toBeGreaterThan(5);
            // Most pages go by a tap on the corner, which is quick; the first, one on the way and the last are pulled up.
            const turns = Array.from({ length: pages }, () => tapCorner);
            for (const open of [0, Math.floor(pages / 2), pages - 1]) turns[open] = pullUp;
            for (const [before, turn] of turns.entries()) {
                await expect(number).toHaveText(`p. ${before + 1} of ${pages}`);
                await book.checkStill();
                await turn();
            }
            await expect(closedCoverBack).toBeVisible();
            await book.checkStill();

            await page.getByRole('button', { name: 'Turn Notebook Over' }).tap();
            await book.move();
            await expect(padBackBanner).toContainText('Journal');
            await book.checkStill();

            await page.getByRole('button', { name: 'To front' }).tap();
            await book.move();
            await expect(closedCoverBack).toBeVisible();
            await book.move({
                pull: { handle: closedCoverBack, right: 0, down: 0.3 * height, isTouch: true },
                release: true,
            });
            await expect(number).toHaveText(`p. ${pages} of ${pages}`);
            await book.checkStill();
        });
    });
}

// Test Description: the corner under the finger has to stay in the page, or an iPhone forgets the finger with it.
test(
    'the last page follows a finger and goes back when it is let go early',
    { tag: '@regression' },
    async ({ page }) => {
        const book = new BookMotion(page);
        await book.open('./#/journal', book.parts.padPage);
        await book.selectors.peelNext.tap();
        await book.move();
        const corner = (await book.selectors.peelNext.elementHandle())!;

        await book.move({
            pull: { handle: book.selectors.peelNext, right: 0, down: -0.1 * PHONE.height, isTouch: true },
        });
        expect(await corner.evaluate((element) => element.isConnected)).toBe(true);
        await book.move({ release: true });

        await expect(book.selectors.closedCoverBack).toBeHidden();
        await book.checkPad({ heading: 'Earlier days' });
    },
);

// Test Description: once the tabs have gone over with their pages, the leather they stood on still turns the page.
test('the leather without tabs turns the page', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    await book.open('./#/journal', book.parts.padPage);
    const pull = { handle: book.parts.padTabRow, right: 0, down: -0.4 * PHONE.height, isTouch: true };

    await book.move({ pull, release: true });
    await book.checkPad({ bottomTabs: [], heading: 'Earlier days' });
    await book.move({ pull, release: true });

    await expect(book.selectors.closedCoverBack).toBeVisible();
});

// Test Description: the notebook is wider and taller than the screen while it turns over, and the window stays still.
test('a notebook in the air adds nothing to scroll to', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    await book.open('./#/schedule', book.parts.padPage);

    await book.move({ pull: { handle: book.selectors.padFlip, right: -150, down: 0 } });
    await expect(book.parts.otherSide).toContainText('Turned page on back');
    await book.checkStill();

    await book.move({ release: true });
    await expect(book.selectors.padBackBanner).toBeVisible();
    await book.checkStill();
});
