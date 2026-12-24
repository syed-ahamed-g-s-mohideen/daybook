import { readFileSync } from 'node:fs';
import { expect, test } from '@pw/fixtures/test';

// Test Description: the served description is the committed openapi.json.
test('the served description matches openapi.json', { tag: '@regression' }, async ({ api }) => {
    const committed: unknown = JSON.parse(readFileSync(new URL('../../../openapi.json', import.meta.url), 'utf8'));

    expect(await api.verifyCall('GET', '/api/openapi.json', 200)).toEqual(committed);
});

// Test Description: an unknown address answers like any other refusal.
test('an unknown address is a 404', { tag: '@regression' }, async ({ api }) => {
    expect(await api.verifyCall('GET', '/api/nothing', 404)).toEqual({ error: 'No such address' });
});

// Test Description: loading sample data needs a date.
test('sample data is refused without a date', { tag: '@regression' }, async ({ api }) => {
    await api.verifyCall('POST', '/api/data/sample', 400);
});
