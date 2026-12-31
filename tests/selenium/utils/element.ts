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
 * Waits until no element matches the selector (or all matches are detached/hidden).
 * @param driver - The browser.
 * @param css - CSS selector.
 */
export async function waitGone(driver: WebDriver, css: string): Promise<void> {
    await waitFor(
        driver,
        async () => ((await driver.findElements(By.css(css))).length === 0 ? true : undefined),
        `${css} is still present`,
    );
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
 * Checks whether an element currently exists in the DOM.
 * @param driver - The browser.
 * @param css - CSS selector.
 * @returns True when at least one element matches.
 */
export async function exists(driver: WebDriver, css: string): Promise<boolean> {
    return (await driver.findElements(By.css(css))).length > 0;
}

/**
 * Types over what a field holds. Uses select-all and backspace so React controlled inputs and multi-line
 * textareas both clear cleanly in Chrome and Firefox.
 * @param driver - The browser.
 * @param css - CSS selector of the field.
 * @param value - What to type.
 */
export async function fill(driver: WebDriver, css: string, value: string) {
    const field = await visible(driver, css);
    const current = await field.getAttribute('value');
    const selectAll = process.platform === 'darwin' ? Key.COMMAND : Key.CONTROL;

    if (current) await field.sendKeys(Key.chord(selectAll, 'a'), Key.BACK_SPACE);
    if (value) await field.sendKeys(value);
}

export const click = async (driver: WebDriver, css: string) => (await visible(driver, css)).click();

export const clickWithText = async (driver: WebDriver, css: string, text: string) =>
    (await withText(driver, css, text)).click();

/**
 * Opens a custom book dropdown inside a modal and picks an option by its data-test value suffix.
 * @param driver - The browser.
 * @param fieldKey - Modal dropdown field key (e.g. "kind", "priority", "category").
 * @param value - Option value suffix.
 */
export async function selectBookOption(driver: WebDriver, fieldKey: string, value: string) {
    await click(driver, `[data-test="select-${fieldKey}"]`);
    await click(driver, `[data-test="option-${fieldKey}-${value}"]`);
}

/**
 * Opens a custom book dropdown inside a modal and picks an option matching the visible label text.
 * @param driver - The browser.
 * @param fieldKey - Modal dropdown field key (e.g. "account", "toAccount", "billAccount").
 * @param label - Visible text of the option.
 */
export async function selectBookOptionByText(driver: WebDriver, fieldKey: string, label: string) {
    await click(driver, `[data-test="select-${fieldKey}"]`);
    await clickWithText(driver, `[data-test="menu-${fieldKey}"] button`, label);
}
