import { deepStrictEqual } from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { By, error, Key, until, type WebDriver, type WebElement } from 'selenium-webdriver';

const TIMEOUT = 10_000;

/**
 * Polls until the check answers with something truthy. An element replaced by a redraw is looked up again.
 * @param driver - The browser.
 * @param check - What to look for.
 * @param message - Shown when it never happens.
 * @returns What the check answered.
 */
export async function waitFor<T>(driver: WebDriver, check: () => Promise<T | undefined>, message: string): Promise<T> {
    const found = await driver.wait(
        async () => {
            try {
                return await check();
            } catch (failure) {
                if (failure instanceof error.StaleElementReferenceError) return undefined;
                throw failure;
            }
        },
        TIMEOUT,
        message,
    );

    return found as T;
}

/**
 * Waits for the page to show what is expected, and reports the difference when it never does.
 * @param driver - The browser.
 * @param read - Reads what is on the page now.
 * @param expected - What it should become.
 */
export async function verifyShows<T>(driver: WebDriver, read: () => Promise<T>, expected: T) {
    let actual: T | undefined;

    try {
        await waitFor(driver, async () => isDeepStrictEqual((actual = await read()), expected), 'The page differs');
    } catch (failure) {
        if (failure instanceof error.TimeoutError) deepStrictEqual(actual, expected);
        throw failure;
    }
}

/**
 * @param scope - The browser, or an element to look inside.
 * @param css - CSS selector.
 * @returns The text of each match, on one line.
 */
export async function textsOf(scope: WebDriver | WebElement, css: string) {
    const elements = await scope.findElements(By.css(css));
    const texts = await Promise.all(elements.map((element) => element.getText()));

    return texts.map((text) => text.replace(/\s+/g, ' ').trim());
}

/**
 * @param driver - The browser.
 * @param css - CSS selector.
 * @returns The first match, once it can be seen.
 */
export async function visible(driver: WebDriver, css: string): Promise<WebElement> {
    const element = await driver.wait(until.elementLocated(By.css(css)), TIMEOUT, `Nothing matches ${css}`);

    await driver.wait(until.elementIsVisible(element), TIMEOUT, `${css} is hidden`);
    return element;
}

/**
 * @param driver - The browser.
 * @param css - CSS selector.
 * @param text - Text the element must contain.
 * @returns The first match that contains the text.
 */
export function withText(driver: WebDriver, css: string, text: string): Promise<WebElement> {
    return waitFor(
        driver,
        async () => {
            for (const element of await driver.findElements(By.css(css))) {
                if ((await element.getText()).includes(text)) return element;
            }
            return undefined;
        },
        `No ${css} contains "${text}"`,
    );
}

/**
 * Types over what a field holds. Keys are used because a React field can miss WebDriver's clear.
 * @param driver - The browser.
 * @param css - CSS selector of the field.
 * @param value - What to type.
 */
export async function fill(driver: WebDriver, css: string, value: string) {
    const field = await visible(driver, css);
    const length = (await field.getAttribute('value'))?.length;

    if (length) await field.sendKeys(Key.END, ...Array<string>(length).fill(Key.BACK_SPACE));
    await field.sendKeys(value);
}

export const click = async (driver: WebDriver, css: string) => (await visible(driver, css)).click();

export const clickWithText = async (driver: WebDriver, css: string, text: string) =>
    (await withText(driver, css, text)).click();
