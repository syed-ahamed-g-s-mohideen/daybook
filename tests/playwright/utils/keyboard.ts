import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Presses Tab until the control has the focus, as a person without a mouse would.
 * @param page - The page.
 * @param target - Control to reach.
 */
export async function tabTo(page: Page, target: Locator) {
    for (let presses = 0; presses < 60; presses += 1) {
        await page.keyboard.press('Tab');
        if (await target.evaluate((element) => element === document.activeElement)) return;
    }
    await expect(target, 'reached with Tab').toBeFocused();
}
