import { randomUUID } from 'node:crypto';
import { test as base } from '@playwright/test';
import { Api } from '@pw/utils/api';
import { NOW } from '@pw/utils/testData';

type Fixtures = {
    workspace: string; // data set this test owns
    api: Api; // that workspace's API
    otherApi: Api; // a second, separate workspace
};

/**
 * Makes the browser state that selects a workspace.
 * @param workspace - Id of the workspace.
 * @returns State with the workspace cookie.
 */
const cookieFor = (workspace: string) => {
    const cookie = { name: 'workspace', value: workspace, domain: 'localhost', path: '/' };

    return {
        cookies: [{ ...cookie, expires: -1, httpOnly: false, secure: false, sameSite: 'Lax' as const }],
        origins: [],
    };
};

export const test = base.extend<Fixtures>({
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
     * @param use - Hands the value to the test.
     * @returns Resolves after the test.
     */
    storageState: async ({ workspace }, use) => use(cookieFor(workspace)),
    /**
     * Freezes the date of the page.
     * @param fixtures - Fixtures of the test.
     * @param fixtures.context - The browser context.
     * @param use - Hands the context to the test.
     */
    context: async ({ context }, use) => {
        await context.clock.setFixedTime(NOW);
        await use(context);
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
     * @param use - Hands the API to the test.
     */
    otherApi: async ({ playwright, baseURL, workspace }, use) => {
        const request = await playwright.request.newContext({
            baseURL,
            storageState: cookieFor(`${workspace.slice(0, 56)}-other`),
        });

        await use(new Api(request));
        await request.dispose();
    },
});

export { expect } from '@playwright/test';
