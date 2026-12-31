import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { Builder, type WebDriver } from 'selenium-webdriver';
import { Options as ChromeOptions } from 'selenium-webdriver/chrome.js';
import { Options as FirefoxOptions } from 'selenium-webdriver/firefox.js';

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
 * Opens the app in a workspace that no other test uses.
 * @param driver - The browser.
 */
export async function openWorkspace(driver: WebDriver) {
    // A cookie can only be added for the site that is open.
    await driver.get(BASE_URL);
    await driver.manage().addCookie({ name: 'workspace', value: `selenium-${randomUUID()}` });
    await driver.navigate().refresh();
}

/**
 * Reads the browser's current local calendar day so assertions match the browser's clock and timezone
 * instead of a date frozen at module load.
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
