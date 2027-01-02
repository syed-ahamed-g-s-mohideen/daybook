import type { Page } from '@playwright/test';

/**
 * Builds the locators of the moving parts of the book.
 * @param page - The page to look in.
 * @returns The locators.
 */
const selectors = (page: Page) => ({
    spread: page.locator('#pc-shell'), // both pages of the open book on a computer
    padPage: page.locator('#pad-live'), // page of the notebook on a phone or tablet
    foldShading: page.locator('#pc-shell > .page-bend'), // light and shade that shape each resting page
    turningRibbons: page.locator('#turn-layer > .silk-ribbon-fabric'), // bookmark while a page is up
    padTabRow: page.locator('.pad-bottom-tabs'), // leather at the foot, with the tabs that are left on it
    padRim: page.locator('.book-cover'), // leather round the notebook
    rolledPage: page.locator('[data-test="rolled-page"]'), // page that is rolled over the top of the notebook
    rehearsal: page.locator('.closed-book-rehearsal'), // copy of the shut book, opened while it rests
    turningLeaves: page.locator('#turn-layer .leaf-canvas'), // the paper in the air, and what goes over with it
    otherSide: page.locator('.pad-3d-face-back'), // back of the notebook while it is turned over
    swingingCover: page.locator('.pc-close-stage'), // cover while it closes over the book
});

export default selectors;
