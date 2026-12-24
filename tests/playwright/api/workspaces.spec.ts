import { Api } from '@pw/utils/api';
import { expect, test } from '@pw/fixtures/test';

const note = { title: 'Private', body: 'Only mine', pinned: false };

// Test Description: one workspace cannot see, change or remove what another saved.
test('workspaces do not share data', { tag: '@smoke' }, async ({ api, otherApi }) => {
    const mine = await api.add('notes', note);

    expect(await otherApi.list('notes')).toEqual([]);
    await otherApi.verifyCall('PATCH', `/api/notes/${mine.id}`, 404, { title: 'Taken' });
    await otherApi.verifyCall('DELETE', `/api/notes/${mine.id}`, 404);
    expect(await api.list('notes')).toEqual([mine]);
});

// Test Description: loading sample data and deleting everything only touch the caller's workspace.
test('clearing one workspace leaves the other', { tag: '@regression' }, async ({ api, otherApi }) => {
    const mine = await api.add('notes', note);
    await otherApi.loadSample();
    expect(await api.list('notes')).toEqual([mine]);

    await otherApi.verifyCall('PUT', '/api/settings', 200, { currency: 'GBP' });
    await otherApi.verifyCall('DELETE', '/api/data', 204);

    expect(await otherApi.list('notes')).toEqual([]);
    expect(await otherApi.verifyCall('GET', '/api/settings', 200)).toEqual({ currency: 'INR' });
    expect(await api.list('notes')).toEqual([mine]);
});

for (const name of ['Capital', 'under_score', '..%2Fescape', 'a'.repeat(65)]) {
    // Test Description: a workspace name outside lowercase letters, digits and hyphens is refused.
    test(`refuses the workspace name ${name.slice(0, 20)}`, { tag: '@regression' }, async ({ playwright, baseURL }) => {
        const request = await playwright.request.newContext({
            baseURL,
            storageState: { cookies: [], origins: [] },
            extraHTTPHeaders: { cookie: `workspace=${name}` },
        });
        const api = new Api(request);

        await api.verifyCall('GET', '/api/notes', 400);
        await api.verifyCall('GET', '/api/settings', 400);
        await api.verifyCall('GET', '/api/today?date=2026-06-10', 400);
        await api.verifyCall('POST', '/api/notes', 400, note);
        await api.verifyCall('DELETE', '/api/notes/nothing', 400);
        await request.dispose();
    });
}
