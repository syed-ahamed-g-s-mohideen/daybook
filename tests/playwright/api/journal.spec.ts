import { TODAY } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';

const DAY = `/api/journal/${TODAY}`;

// Test Description: a day has one entry, which writing again replaces and emptying removes.
test('the entry of a day is saved, replaced and removed', { tag: '@smoke' }, async ({ api }) => {
    await api.verifyCall('PUT', DAY, 200, { text: 'First', mood: 'okay' });
    await api.verifyCall('PUT', DAY, 200, { text: 'Second' });

    expect(await api.list('journal')).toEqual([{ date: TODAY, text: 'Second' }]);

    await api.verifyCall('PUT', DAY, 204, { text: '' });
    expect(await api.list('journal')).toEqual([]);
});

const REFUSED: [what: string, path: string, body: Record<string, unknown>, field: string][] = [
    ['a day that does not exist', '/api/journal/2026-02-30', { text: 'x' }, 'date'],
    ['a text of 20001 characters', DAY, { text: 'a'.repeat(20_001) }, 'text'],
    ['a mood that does not exist', DAY, { text: 'x', mood: 'elated' }, 'mood'],
    ['a missing text', DAY, { mood: 'good' }, 'text'],
];

for (const [what, path, body, field] of REFUSED) {
    // Test Description: the refusal names the field that is wrong and nothing is saved.
    test(`refuses an entry with ${what}`, { tag: '@regression' }, async ({ api }) => {
        const answer = await api.verifyCall<{ error: string }>('PUT', path, 400, body);

        expect(answer.error).toMatch(new RegExp(`^${field}[.:]`));
        expect(await api.list('journal')).toEqual([]);
    });
}

// Test Description: the journal belongs to its workspace, and clearing removes it.
test('entries stay in their workspace until it is cleared', { tag: '@regression' }, async ({ api, otherApi }) => {
    await api.verifyCall('PUT', DAY, 200, { text: 'Mine' });

    expect(await otherApi.list('journal')).toEqual([]);
    await api.verifyCall('DELETE', '/api/data', 204);
    expect(await api.list('journal')).toEqual([]);
});

// Test Description: the sample data holds many earlier days and none for today.
test('the sample data fills earlier days', { tag: '@regression' }, async ({ api }) => {
    await api.loadSample();

    const entries = await api.verifyCall<{ date: string }[]>('GET', '/api/journal', 200);

    expect(entries.length).toBeGreaterThan(20);
    expect(entries.filter((entry) => entry.date >= TODAY)).toEqual([]);
});
