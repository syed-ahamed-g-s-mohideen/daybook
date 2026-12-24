import { expect, type Page } from '@playwright/test';

export const verifyNoSidewaysScroll = async (page: Page) => {
    const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

    expect(extra, 'pixels wider than the screen').toBeLessThanOrEqual(0);
};
