import type { Page } from '@playwright/test';
import { BookMotion } from '@pw/pages/bookMotion/bookMotion';
import { ROUTES } from '@pw/utils/routes';
import { eventsOfToday } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';
import { SAMPLE } from '../../sample';

const PHONE = { width: 390, height: 844 };
const TABLET = { width: 768, height: 1024 };
const LATER_TABS = ['Notes', 'Money', 'Journal'];
const SCHEDULE = './#/schedule';
const FIRST_EVENT = 'Edit Event 1';
/**
 * Finds the route of a page, which tells when the page is ready.
 * @param name - Name of the route.
 * @returns The route.
 */
const readyOn = (name: string) => ROUTES.find((route) => route.name === name)!;

test.use({ viewport: PHONE });

test.beforeEach(({ api }) => api.loadSample());

// Test Description: the last page pulls to the back cover.
test('the last page rolls over to the back cover', { tag: '@regression' }, async ({ page, api }) => {
    // With one account and no entries, Accounts and the journal are two pages each: one for each half.
    await api.verifyCall('DELETE', '/api/data', 204);
    await api.add('accounts', { name: SAMPLE.bank, type: 'bank', opening: 0 });
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Accounts');
    await book.open(path, ready(page));
    const { height } = (await book.parts.padPage.boundingBox())!;
    const pullUp = { handle: book.selectors.peelNext, right: 0, down: -0.3 * height };

    await book.move({ pull: pullUp, release: true });
    await book.checkChapter('Money');
    await book.move({ pull: pullUp, release: true });
    await book.checkChapter('Journal');
    await book.move({ pull: pullUp, release: true });

    await book.move({ pull: { handle: book.selectors.peelNext, right: 0, down: -0.15 * height }, release: true });
    await expect(book.selectors.closedCoverBack).toBeHidden();
    await book.checkChapter('Journal');

    await book.move({ pull: pullUp, release: true });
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

// Test Description: the leather under the closed cover pulls it open.
test('the rim pulls the notebook open', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    await book.open('./', book.selectors.closedCoverFront);

    await book.move({ pull: { handle: book.parts.padRim, right: 0, down: -200, isFromFoot: true }, release: true });

    await expect(book.selectors.closedCoverFront).toBeHidden();
});

// Test Description: a held page keeps its scroll position.
test('a scrolled page keeps its place', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Today');
    await book.open(path, ready(page));
    const { height } = (await book.parts.padPage.boundingBox())!;
    // The pages of the notebook are made to fit, so this one is given more than it holds.
    await book.parts.padPage.evaluate((element) => {
        const more = document.createElement('div');
        more.style.minHeight = '900px';
        element.append(more);
        element.scrollTo(0, 300);
    });

    await book.move({ pull: { handle: book.selectors.peelNext, right: 0, down: -0.15 * height } });
    await expect(book.parts.turningLeaves).toHaveAttribute('data-scrolled', '300');
    await book.move({ release: true });
    await expect(book.parts.padPage).toHaveJSProperty('scrollTop', 300);

    await book.move({ pull: { handle: book.selectors.peelNext, right: 0, down: -0.3 * height }, release: true });
    await expect(page.getByTestId('page-number')).toContainText('p. 2 of');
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

// Test Description: on the back, a pull let go early leaves the page that was open.
test('a back page let go early stays where it was', { tag: '@regression' }, async ({ page, api }) => {
    await api.verifyCall('DELETE', '/api/data', 204);
    for (const event of eventsOfToday(16)) await api.add('events', event);
    const book = new BookMotion(page);
    await book.open('./#/notes', book.chapterTab('Notes'));
    const { height } = (await book.parts.padPage.boundingBox())!;
    const pager = book.selectors.listPager('schedule');
    await book.selectors.padFlip.click();
    await book.move();
    await book.selectors.padBackNext.click();
    await book.move();
    await book.selectors.listNext('schedule').click();
    await book.move();
    await expect(pager).toHaveAttribute('data-page', '2/3');

    await book.move({ pull: { handle: book.selectors.peelNext, right: 0, down: -0.1 * height }, release: true });
    await expect(pager).toHaveAttribute('data-page', '2/3');

    // A full pull on the back goes to another chapter.
    await book.move({ pull: { handle: book.selectors.peelNext, right: 0, down: -0.3 * height }, release: true });
    await expect(pager).toBeHidden();
});

/**
 * Presses a button twice before the book can draw anything. A list draws its button anew with its page, so the second
 * press looks for it again, as a finger would find it.
 * @param page - The page.
 * @param name - Test name of the button.
 * @returns Once both presses are heard.
 */
const pressTwice = (page: Page, name: string) =>
    page.evaluate((selector) => {
        for (let press = 0; press < 2; press += 1) document.querySelector<HTMLElement>(selector)!.click();
    }, `[data-test="${name}"]`);

// Test Description: the second press comes while the first page is being made ready to turn, and is not lost.
test('two quick presses turn two pages', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    await book.open('./#/', book.parts.padPage);
    await expect(page.getByTestId('page-number')).toContainText('p. 1 of');

    await pressTwice(page, 'peel-next');
    await book.move();

    await expect(page.getByTestId('page-number')).toContainText('p. 3 of');
});

// Test Description: the same within a list on the back, whose pages turn in their own way.
test('two quick presses turn two pages of a list on the back', { tag: '@regression' }, async ({ page, api }) => {
    await api.verifyCall('DELETE', '/api/data', 204);
    for (const event of eventsOfToday(16)) await api.add('events', event);
    const book = new BookMotion(page);
    await book.open('./#/notes', book.chapterTab('Notes'));
    const pager = book.selectors.listPager('schedule');
    await book.selectors.padFlip.click();
    await book.move();
    await book.selectors.padBackNext.click();
    await book.move();
    await expect(pager).toHaveAttribute('data-page', '1/3');

    await pressTwice(page, 'subpage-next-schedule');
    await book.move();

    await expect(pager).toHaveAttribute('data-page', '3/3');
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

for (const viewport of [PHONE, TABLET]) {
    test.describe(`pages of a section, ${viewport.width} pixels wide`, () => {
        test.use({ viewport });

        // Sixteen events fill three pages of Schedule at either width.
        test.beforeEach(async ({ api }) => {
            await api.verifyCall('DELETE', '/api/data', 204);
            for (const event of eventsOfToday(16)) await api.add('events', event);
        });

        // Test Description: the curl under the pointer belongs to the page edge and never lies over a tab.
        test('the curl of the foot stays on the edge of the page', { tag: '@regression' }, async ({ page }) => {
            const book = new BookMotion(page);
            await book.open(SCHEDULE, page.getByRole('button', { name: FIRST_EVENT, exact: true }));

            await book.checkFootCurl();
        });

        // Test Description: the foot turns page by page, and the tab of the open chapter keeps its place until the
        // chapter is over.
        test('dragging up turns through a section and then to the next', { tag: '@regression' }, async ({ page }) => {
            const book = new BookMotion(page);
            await book.open(SCHEDULE, page.getByRole('button', { name: FIRST_EVENT, exact: true }));
            const { height } = (await book.parts.padPage.boundingBox())!;
            const pullUp = { handle: book.selectors.peelNext, right: 0, down: -0.3 * height };
            const first = { openTab: 'Schedule', bottomTabs: ['Schedule', ...LATER_TABS], edges: 3 };
            // Its tab has gone to the back with the first page.
            const turned = { bottomTabs: LATER_TABS, edges: 3 };
            const pager = book.selectors.listPager('schedule');

            await book.checkPad({ ...first, heading: 'Routines & Highlights' });

            // Held half way, the tab of Schedule is on neither side: it goes over with its page.
            await book.move({ pull: pullUp });
            await book.checkPad({ bottomTabs: LATER_TABS });
            await book.move({ release: true });
            await book.checkPad({ ...turned, heading: 'Upcoming 30 Days' });
            await expect(page).toHaveURL(/#\/schedule$/);

            await book.move({ pull: pullUp, release: true });
            await book.checkPad({ ...turned, heading: 'Schedule, continued' });
            await expect(pager).toHaveAttribute('data-page', /^2\//);

            // A taller page holds more, so the agenda runs to two pages or to three.
            const pages = Number((await pager.evaluate((element) => element.dataset.page!)).split('/')[1]);
            for (let next = 3; next <= pages; next += 1) await book.move({ pull: pullUp, release: true });
            await expect(pager).toHaveAttribute('data-page', `${pages}/${pages}`);

            await book.move({ pull: pullUp, release: true });
            await book.checkChapter('Notes');

            await book.move({
                pull: { handle: book.parts.rolledPage, right: 0, down: 0.3 * height },
                release: true,
            });
            await book.checkPad(turned);
            await expect(pager).toHaveAttribute('data-page', `${pages}/${pages}`);

            // Pulled down page by page, the first page brings its tab back.
            for (let page = pages; page >= 1; page -= 1) {
                await book.move({
                    pull: { handle: book.parts.rolledPage, right: 0, down: 0.3 * height },
                    release: true,
                });
            }
            await book.checkPad({ ...first, heading: 'Routines & Highlights' });
        });

        // Test Description: the tab of the open chapter pulls its page over, and the rolled page brings it back.
        test('the tabs drag the pages of their section', { tag: '@regression' }, async ({ page }) => {
            const book = new BookMotion(page);
            await book.open(SCHEDULE, page.getByRole('button', { name: FIRST_EVENT, exact: true }));
            const { height } = (await book.parts.padPage.boundingBox())!;

            await book.move({
                pull: { handle: book.chapterTab('Schedule'), right: 0, down: -0.4 * height },
                release: true,
            });
            await book.checkPad({ bottomTabs: LATER_TABS, heading: 'Upcoming 30 Days' });

            await book.move({
                pull: { handle: book.parts.rolledPage, right: 0, down: 0.3 * height },
                release: true,
            });
            await book.checkPad({ openTab: 'Schedule', heading: 'Routines & Highlights' });
        });

        // Test Description: a finger on the page moves nothing; only its foot turns it.
        test.describe('with a finger', () => {
            test.use({ hasTouch: true });

            test(
                'a swipe leaves the page where it is, and one from its foot turns it',
                { tag: '@regression' },
                async ({ page, api }) => {
                    await api.verifyCall('DELETE', '/api/data', 204);
                    await api.loadSample();
                    const book = new BookMotion(page);
                    const { path, ready } = readyOn('Today');
                    await book.open(path, ready(page));
                    const swipe = { right: 0, down: -0.35 * viewport.height, isTouch: true };

                    await book.move({ pull: { handle: book.parts.padPage, ...swipe }, release: true });
                    await book.checkStill();
                    await book.checkPad({ openTab: 'Today', heading: 'Overview & Bills' });

                    await book.move({ pull: { handle: book.selectors.peelNext, ...swipe }, release: true });
                    await expect(page.getByTestId('page-number')).toContainText('p. 2 of');
                    await expect(book.parts.padPage).toHaveJSProperty('scrollTop', 0);
                },
            );
        });
    });
}

// Test Description: open on front, pressed while pages are still going by, opens the chapter that was picked.
test('open on front during a riffle opens the chapter picked', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Journal');
    await book.open(path, ready(page));
    await book.selectors.padFlip.click();
    await book.move();
    await expect(book.selectors.padBringFront).toBeVisible();

    // Today lies five chapters back, so its tab is pressed and the front asked for before the pages are there.
    await book.selectors.padTab('Today').click();
    await book.selectors.padBringFront.click();
    await book.move();

    await expect(book.parts.padPage).toHaveAttribute('data-chapter', 'Today');
    await expect(book.selectors.padBringFront).toBeHidden();
});

// Test Description: an address gone to while pages are still going by is where the book stays.
test('an address changed during a riffle is not written over', { tag: '@regression' }, async ({ page }) => {
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Today');
    await book.open(path, ready(page));

    await book.selectors.padTab('Journal').click();
    await page.evaluate(() => (window.location.hash = '#/money'));
    await book.move();

    await expect(book.parts.padPage).toHaveAttribute('data-chapter', 'Money');
    await expect(page).toHaveURL(/#\/money/);
});

// Test Description: a reader who asks for less motion gets the chapter picked, with no pages going by.
test('a tab opens its chapter at once when less motion is asked for', { tag: '@regression' }, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const book = new BookMotion(page);
    const { path, ready } = readyOn('Today');
    await book.open(path, ready(page));

    await book.selectors.padTab('Journal').click();

    await expect(book.parts.padPage).toHaveAttribute('data-chapter', 'Journal');
    await expect(book.parts.turningLeaves).toHaveCount(0);
});
