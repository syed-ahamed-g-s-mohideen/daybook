import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { Builder, type WebDriver } from 'selenium-webdriver';
import { Options as ChromeOptions } from 'selenium-webdriver/chrome.js';
import { Options as FirefoxOptions } from 'selenium-webdriver/firefox.js';
import { ADMIN } from '../../admin';

export const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4340';

const SCREENSHOTS = 'test-results/selenium';

/**
 * Starts the browser that the tests drive.
 * @returns A headless Chrome, or Firefox when BROWSER=firefox.
 */
export function startBrowser(): Promise<WebDriver> {
    const builder = new Builder();

    if (process.env.BROWSER === 'firefox') {
        const options = new FirefoxOptions();
        options.addArguments('-headless', '--width=1280', '--height=900');
        return builder.forBrowser('firefox').setFirefoxOptions(options).build();
    }

    const options = new ChromeOptions();
    options.addArguments('--headless=new', '--window-size=1280,900');
    return builder.forBrowser('chrome').setChromeOptions(options).build();
}

/**
 * Signs the Admin in on the site that is open, which sets the session cookie.
 * @param driver - The browser.
 * @returns Nothing, once signed in.
 */
export function signIn(driver: WebDriver): Promise<void> {
    return driver.executeScript<void>(
        `return fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(arguments[0]),
        }).then((answer) => { if (!answer.ok) throw new Error('sign in failed: ' + answer.status); });`,
        ADMIN,
    );
}

/**
 * Opens the app signed in, in a workspace that no other test uses.
 * @param driver - The browser.
 */
export async function openWorkspace(driver: WebDriver) {
    // A cookie can only be added for the site that is open.
    await driver.get(BASE_URL);
    await driver.manage().addCookie({ name: 'workspace', value: `selenium-${randomUUID()}` });
    await signIn(driver);
    await driver.navigate().refresh();
}

/**
 * Adds items to the workspace of the open page without going through the pages.
 * @param driver - The browser.
 * @param list - List to add to, such as "events".
 * @param bodies - The new items.
 * @returns Nothing, once all are saved.
 */
export function addItems(driver: WebDriver, list: string, bodies: object[]): Promise<void> {
    return driver.executeScript<void>(
        `const [list, bodies] = arguments;
        const headers = { 'content-type': 'application/json' };
        return bodies.reduce(
            (before, body) =>
                before.then(() => fetch('/api/' + list, { method: 'POST', headers, body: JSON.stringify(body) })),
            Promise.resolve(),
        );`,
        list,
        bodies,
    );
}

/**
 * Reads today's date from the browser.
 * @param driver - The running browser.
 * @returns Date as YYYY-MM-DD in the browser's local timezone.
 */
export function readBrowserLocalDay(driver: WebDriver): Promise<string> {
    return driver.executeScript<string>(`
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        return year + '-' + month + '-' + day;
    `);
}

/**
 * Keeps a picture of the page for a failed test.
 * @param driver - The browser.
 * @param title - Name of the test, used for the file name.
 */
export async function saveScreenshot(driver: WebDriver, title: string) {
    const file = `${SCREENSHOTS}/${title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`;

    await mkdir(SCREENSHOTS, { recursive: true });
    await writeFile(file, await driver.takeScreenshot(), 'base64');
}
