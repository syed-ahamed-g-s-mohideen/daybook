import { deepStrictEqual, fail } from 'node:assert/strict';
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
 * Reads the text of every match as it is written in the page, whatever the styles make of it. All matches are read at
 * once, so that a redraw cannot come between them.
 * @param driver - The browser.
 * @param css - CSS selector.
 * @returns The text content of each match, in the order of the document.
 */
export function contentsOf(driver: WebDriver, css: string): Promise<string[]> {
    return driver.executeScript<string[]>(
        'return Array.from(document.querySelectorAll(arguments[0]), (element) => element.textContent);',
        css,
    );
}

/**
 * Reads the parts of the one row that holds a button, such as the "Edit" button of an entry.
 * @param driver - The browser.
 * @param row - CSS selector of the rows.
 * @param label - aria-label of a button inside the wanted row.
 * @param parts - CSS selector of each part inside the row; an empty selector means the whole row.
 * @returns The text of each part, null where the row has none, or null when no row holds the button.
 */
export function partsOfRow<Part extends string>(
    driver: WebDriver,
    row: string,
    label: string,
    parts: Record<Part, string>,
): Promise<Record<Part, string | null> | null> {
    return driver.executeScript<Record<Part, string | null> | null>(
        `const [rows, label, parts] = arguments;
        const row = Array.from(document.querySelectorAll(rows)).find((candidate) =>
            Array.from(candidate.querySelectorAll('[aria-label]')).some(
                (button) => button.getAttribute('aria-label') === label,
            ),
        );
        if (!row) return null;
        return Object.fromEntries(
            Object.entries(parts).map(([name, css]) => {
                const part = css ? row.querySelector(css) : row;
                return [name, part ? part.textContent : null];
            }),
        );`,
        row,
        label,
        parts,
    );
}

/**
 * Waits until the row that holds a button shows what is given. Parts that are left out are not compared.
 * @param driver - The browser.
 * @param row - CSS selector of the rows.
 * @param label - aria-label of a button inside the wanted row.
 * @param parts - CSS selector of each part inside the row.
 * @param expected - Text of the parts to compare, null for a part that the row must not have.
 */
export async function verifyRow<Part extends string>(
    driver: WebDriver,
    row: string,
    label: string,
    parts: Record<Part, string>,
    expected: Partial<Record<Part, string | null>>,
) {
    const wanted = Object.entries(expected).filter(([, text]) => text !== undefined);
    /**
     * Reads the parts of the row that are checked.
     * @returns Each part with its text, or nothing when there is no such row.
     */
    const read = async () => {
        const found = await partsOfRow(driver, row, label, parts);

        return found && Object.fromEntries(wanted.map(([name]) => [name, found[name as Part]]));
    };

    await verifyShows(driver, read, Object.fromEntries(wanted));
}

/**
 * Waits until the first match shows a text.
 * @param driver - The browser.
 * @param css - CSS selector.
 * @param text - Text that the first match must come to show.
 */
export async function verifyText(driver: WebDriver, css: string, text: string) {
    await verifyShows(driver, async () => (await contentsOf(driver, css))[0], text);
}

/**
 * Waits until the first match holds a text among its own.
 * @param driver - The browser.
 * @param css - CSS selector.
 * @param text - Text that the first match must come to contain.
 */
export async function verifyContains(driver: WebDriver, css: string, text: string) {
    let actual = '';

    try {
        await waitFor(driver, async () => (actual = (await contentsOf(driver, css))[0] ?? '').includes(text), '');
    } catch (failure) {
        if (!(failure instanceof error.TimeoutError)) throw failure;
        fail(`${css} shows "${actual}", which does not contain "${text}"`);
    }
}

/**
 * Waits until the page has a number of matches.
 * @param driver - The browser.
 * @param css - CSS selector.
 * @param count - Number of matches that there must come to be.
 */
export async function verifyCount(driver: WebDriver, css: string, count: number) {
    await verifyShows(driver, async () => (await driver.findElements(By.css(css))).length, count);
}

/**
 * Waits for the first match that is shown.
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
 * Waits for the first match that shows a text.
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

/**
 * Clicks the first visible match.
 * @param driver - The browser.
 * @param css - CSS selector.
 * @returns Nothing, once it is clicked.
 */
export const click = async (driver: WebDriver, css: string) => (await visible(driver, css)).click();

/**
 * Clicks the first match that shows a text.
 * @param driver - The browser.
 * @param css - CSS selector.
 * @param text - Text of the match.
 * @returns Nothing, once it is clicked.
 */
export const clickWithText = async (driver: WebDriver, css: string, text: string) =>
    (await withText(driver, css, text)).click();
