import type { Api } from '@pw/utils/api';
import { expect, test } from '@pw/fixtures/test';

type Checklist = {
    id: string;
    name: string;
    items: { id: string; text: string; done: boolean }[];
};

/**
 * Adds an empty checklist.
 * @param api - The API of the workspace.
 * @returns The saved list.
 */
const createList = (api: Api) => api.add('checklists', { name: 'Packing', items: [] }) as Promise<Checklist>;

// Test Description: adds, toggles, toggles all and removes items through the nested checklist item endpoints.
test('checklist item endpoints manage items', { tag: '@regression' }, async ({ api }) => {
    const list = await createList(api);

    const added = await api.verifyCall<Checklist>('POST', `/api/checklists/${list.id}/items`, 201, {
        text: 'Passport',
    });
    expect(added.items).toHaveLength(1);
    expect(added.items[0]).toMatchObject({ text: 'Passport', done: false });
    const itemId = added.items[0].id;

    const second = await api.verifyCall<Checklist>('POST', `/api/checklists/${list.id}/items`, 201, {
        text: 'Charger',
    });
    expect(second.items).toHaveLength(2);

    const toggled = await api.verifyCall<Checklist>('PATCH', `/api/checklists/${list.id}/items/${itemId}`, 200, {
        done: true,
    });
    expect(toggled.items.find((item) => item.id === itemId)?.done).toBe(true);

    const allDone = await api.verifyCall<Checklist>('PATCH', `/api/checklists/${list.id}/items`, 200, { done: true });
    expect(allDone.items.every((item) => item.done)).toBe(true);

    const allOpen = await api.verifyCall<Checklist>('PATCH', `/api/checklists/${list.id}/items`, 200, { done: false });
    expect(allOpen.items.every((item) => !item.done)).toBe(true);

    await api.verifyCall('DELETE', `/api/checklists/${list.id}/items/${itemId}`, 204);
    const [after] = await api.list('checklists');
    expect((after.items as { text: string }[]).map((item) => item.text)).toEqual(['Charger']);
});

// Test Description: invalid bodies return 400 on every checklist item endpoint that accepts a body.
test('checklist item endpoints reject invalid bodies', { tag: '@regression' }, async ({ api }) => {
    const list = await createList(api);
    const added = await api.verifyCall<Checklist>('POST', `/api/checklists/${list.id}/items`, 201, {
        text: 'Torch',
    });
    const itemId = added.items[0].id;

    await api.verifyCall('POST', `/api/checklists/${list.id}/items`, 400, { text: '' });
    await api.verifyCall('POST', `/api/checklists/${list.id}/items`, 400, {});
    await api.verifyCall('PATCH', `/api/checklists/${list.id}/items`, 400, { done: 'yes' });
    await api.verifyCall('PATCH', `/api/checklists/${list.id}/items/${itemId}`, 400, { done: 'yes' });
});

// Test Description: unknown checklist or item ids return 404 on every checklist item endpoint.
test('checklist item endpoints return 404 for unknown ids', { tag: '@regression' }, async ({ api }) => {
    const list = await createList(api);

    await api.verifyCall('POST', '/api/checklists/missing/items', 404, { text: 'Tent' });
    await api.verifyCall('PATCH', '/api/checklists/missing/items', 404, { done: true });
    await api.verifyCall('PATCH', `/api/checklists/${list.id}/items/missing`, 404, { done: true });
    await api.verifyCall('PATCH', '/api/checklists/missing/items/missing', 404, { done: true });
    await api.verifyCall('DELETE', `/api/checklists/${list.id}/items/missing`, 404);
    await api.verifyCall('DELETE', '/api/checklists/missing/items/missing', 404);
});
