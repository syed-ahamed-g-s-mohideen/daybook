import { randomUUID } from 'node:crypto';
import { test as base } from '@playwright/test';
import { Api } from '@pw/utils/api';
import { NOW } from '@pw/utils/testData';

type Fixtures = {
    workspace: string; // data set this test owns
    api: Api; // that workspace's API
    otherApi: Api; // a second, separate workspace
};

const cookieFor = (workspace: string) => {
    const cookie = { name: 'workspace', value: workspace, domain: 'localhost', path: '/' };

    return {
        cookies: [{ ...cookie, expires: -1, httpOnly: false, secure: false, sameSite: 'Lax' as const }],
        origins: [],
    };
};

export const test = base.extend<Fixtures>({
    workspace: async ({}, use) => use(`pw-${randomUUID()}`),
    // Both the page and the request fixture start from this state.
    storageState: async ({ workspace }, use) => use(cookieFor(workspace)),
    context: async ({ context }, use) => {
        await context.clock.setFixedTime(NOW);
        await use(context);
    },
    api: async ({ request }, use) => use(new Api(request)),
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
