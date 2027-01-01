import type { WebDriver } from 'selenium-webdriver';
import { openWorkspace, saveScreenshot, startBrowser } from './browser';

/**
 * Gives each test its own browser and workspace.
 * @returns Reads the browser of the running test.
 */
export function useBrowser() {
    let driver: WebDriver | undefined;

    beforeEach(async () => {
        driver = await startBrowser();
        await openWorkspace(driver);
    });

    afterEach(async function () {
        try {
            if (driver && this.currentTest?.state !== 'passed') {
                await saveScreenshot(driver, this.currentTest!.fullTitle());
            }
        } finally {
            await driver?.quit();
            driver = undefined;
        }
    });

    return () => driver!;
}
