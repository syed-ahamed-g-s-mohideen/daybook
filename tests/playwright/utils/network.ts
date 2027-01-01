import type { Page } from '@playwright/test';

/**
 * Holds matching requests until released.
 * @param page - Page to intercept requests on.
 * @param method - HTTP method to hold (for example 'POST' or 'PATCH').
 * @param url - URL glob pattern passed to page.route.
 * @returns Release function and the number of matching requests held so far.
 */
export async function holdRequest(page: Page, method: string, url: string) {
    /**
     * Lets the held requests go on; replaced as soon as there is something to let go.
     */
    let release = () => {};
    const released = new Promise<void>((resolve) => {
        release = resolve;
    });
    const state = { count: 0 };

    await page.route(url, async (route) => {
        if (route.request().method() !== method) {
            await route.continue();
            return;
        }
        state.count += 1;
        await released;
        await route.continue();
    });

    return {
        release,
        /**
         * Counts the matching requests that were held.
         * @returns The number so far.
         */
        get count() {
            return state.count;
        },
    };
}

/**
 * Lets the server answer the first matching request at once, and holds the answer back from the page.
 * @param page - Page to intercept requests on.
 * @param url - URL glob pattern passed to page.route.
 * @returns Release function, and whether the answer is being held.
 */
export async function holdAnswer(page: Page, url: string) {
    /**
     * Lets the held answer go on; replaced as soon as there is something to let go.
     */
    let release = () => {};
    const released = new Promise<void>((resolve) => {
        release = resolve;
    });
    const state = { isHeld: false };

    await page.route(
        url,
        async (route) => {
            const response = await route.fetch();
            state.isHeld = true;
            await released;
            await route.fulfill({ response });
        },
        { times: 1 },
    );

    return {
        release,
        /**
         * Tells whether the server has answered and the page is still waiting.
         * @returns True once it is.
         */
        get isHeld() {
            return state.isHeld;
        },
    };
}
