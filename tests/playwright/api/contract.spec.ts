import { readFileSync } from 'node:fs';
import { expect, test } from '@pw/fixtures/test';

// Test Description: the served description is the committed openapi.json.
test('the served description matches openapi.json', { tag: '@regression' }, async ({ api }) => {
    const committed: unknown = JSON.parse(readFileSync(new URL('../../../openapi.json', import.meta.url), 'utf8'));

    expect(await api.verifyCall('GET', '/api/openapi.json', 200)).toEqual(committed);
});

// Test Description: an unknown address is refused in the same shape.
test('an unknown address is a 404', { tag: '@regression' }, async ({ request }) => {
    const response = await request.get('/api/nothing');

    expect(response.status()).toBe(404);
    expect(await response.json()).toEqual({ error: 'No such address' });
});

// Test Description: sample data needs a date.
test('sample data is refused without a date', { tag: '@regression' }, async ({ api }) => {
    const answer = await api.verifyCall<{ error: string }>('POST', '/api/data/sample', 400);

    expect(answer.error).toMatch(/^date: /);
    expect(await api.list('notes')).toEqual([]);
});
