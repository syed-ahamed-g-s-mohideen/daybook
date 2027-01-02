import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { type BrowserContext, type Cookie, test as base } from '@playwright/test';
import { Api } from '@pw/utils/api';
import { NOW } from '@pw/utils/testData';
import { ADMIN } from '../../admin';

type Fixtures = {
    workspace: string; // data set this test owns
    api: Api; // that workspace's API
    otherApi: Api; // a second, separate workspace
};

type WorkerFixtures = { session: Cookie[] }; // the Admin, signed in once for each worker

/**
 * Makes the browser state that selects a workspace and carries the session.
 * @param workspace - Id of the workspace.
 * @param session - Cookies of the signed-in Admin.
 * @returns State with both cookies.
 */
const cookieFor = (workspace: string, session: Cookie[]) => {
    const cookie = { name: 'workspace', value: workspace, domain: 'localhost', path: '/' };

    return {
        cookies: [{ ...cookie, expires: -1, httpOnly: false, secure: false, sameSite: 'Lax' as const }, ...session],
        origins: [],
    };
};

/**
 * Saves which code the open pages have run, where the report of Cypress is made from.
 * @param context - The browser of the test.
 */
const keepCoverage = async (context: BrowserContext) => {
    mkdirSync('.nyc_output', { recursive: true });
    for (const page of context.pages()) {
        const counts = await page.evaluate(() => (window as { __coverage__?: object }).__coverage__);

        if (counts) writeFileSync(`.nyc_output/playwright-${randomUUID()}.json`, JSON.stringify(counts));
    }
};

export const test = base.extend<Fixtures, WorkerFixtures>({
    // The demo has no server to sign in to; its tests sign in on the page.
    session: [
        /**
         * Signs the Admin in once, so that each test need not.
         * @param fixtures - Fixtures of the worker.
         * @param fixtures.playwright - Makes request contexts.
         * @param use - Hands the cookies to the tests.
         * @param info - Names the project that runs.
         */
        async ({ playwright }, use, info) => {
            const request = await playwright.request.newContext({ baseURL: info.project.use.baseURL });
            const answer = info.project.name === 'demo' ? null : await request.post('/api/auth/login', { data: ADMIN });
            const { cookies } = await request.storageState();

            if (answer && !answer.ok()) throw new Error(`The Admin could not sign in: ${answer.status()}`);
            await use(cookies);
            await request.dispose();
        },
        { scope: 'worker' },
    ],
    /**
     * Gives each test a workspace of its own.
     * @param fixtures - No other fixture is needed.
     * @param use - Hands the value to the test.
     * @returns Resolves after the test.
     */
    workspace: async ({}, use) => use(`pw-${randomUUID()}`),
    // Both the page and the request fixture start from this state.
    /**
     * Starts the page and the request fixture in the workspace of the test.
     * @param fixtures - Fixtures of the test.
     * @param fixtures.workspace - Its workspace.
     * @param fixtures.session - The signed-in Admin.
     * @param use - Hands the value to the test.
     * @returns Resolves after the test.
     */
    storageState: async ({ workspace, session }, use) => use(cookieFor(workspace, session)),
    /**
     * Freezes the date of the page.
     * @param fixtures - Fixtures of the test.
     * @param fixtures.context - The browser context.
     * @param use - Hands the context to the test.
     */
    context: async ({ context }, use) => {
        await context.clock.setFixedTime(NOW);
        await use(context);
        if (process.env.COVERAGE) await keepCoverage(context);
    },
    /**
     * Gives the API of the workspace.
     * @param fixtures - Fixtures of the test.
     * @param fixtures.request - Sends requests with the workspace cookie.
     * @param use - Hands the API to the test.
     * @returns Resolves after the test.
     */
    api: async ({ request }, use) => use(new Api(request)),
    /**
     * Gives the API of a second workspace, to prove that the two are apart.
     * @param fixtures - Fixtures of the test.
     * @param fixtures.playwright - Makes request contexts.
     * @param fixtures.baseURL - Address of the app.
     * @param fixtures.workspace - Workspace of the test.
     * @param fixtures.session - The signed-in Admin.
     * @param use - Hands the API to the test.
     */
    otherApi: async ({ playwright, baseURL, workspace, session }, use) => {
        const request = await playwright.request.newContext({
            baseURL,
            storageState: cookieFor(`${workspace.slice(0, 56)}-other`, session),
        });

        await use(new Api(request));
        await request.dispose();
    },
});

export { expect } from '@playwright/test';
