import { ChecklistsPage } from '@pw/pages/checklistsPage/checklistsPage';
import type { Api } from '@pw/utils/api';
import { holdRequest } from '@pw/utils/network';
import { expect, test } from '@pw/fixtures/test';

/**
 * Stores a list of three items.
 * @param api - API of the test's workspace.
 * @param name - Title of the list.
 * @param done - Whether its items are ticked.
 */
const seedList = async (api: Api, name = 'Camping', done = false) => {
    const items = ['Tent', 'Torch', 'Map'].map((text, index) => ({ id: `i${index}`, text, done }));

    await api.add('checklists', { name, items });
};

/**
 * Lists the seeded items as a card shows them.
 * @param ticked - Items that are ticked.
 * @returns Every item of the list, from the top down.
 */
const camping = (ticked: string[]) => ['Tent', 'Torch', 'Map'].map((text) => ({ text, done: ticked.includes(text) }));

// Test Description: a new list takes items and counts the ticked ones.
test('a checklist can be made and ticked off', { tag: '@smoke' }, async ({ page, api }) => {
    const checklists = new ChecklistsPage(page);
    await checklists.visit('/checklists');
    await checklists.checkLists({ names: [] });

    await checklists.addList('Gym bag', ['Towel']);
    await checklists.checkList('Gym bag', { items: [{ text: 'Towel', done: false }] });
    await checklists.configureList('Gym bag', { add: ['Shoes'], tick: ['Towel'] });

    await checklists.checkList('Gym bag', {
        items: [
            { text: 'Towel', done: true },
            { text: 'Shoes', done: false },
        ],
        typedItem: '',
    });
    expect(await api.list('checklists')).toMatchObject([
        {
            name: 'Gym bag',
            items: [
                { text: 'Towel', done: true },
                { text: 'Shoes', done: false },
            ],
        },
    ]);
});

// Test Description: a finished list can be cleared to use again.
test('every tick can be cleared', { tag: '@regression' }, async ({ page, api }) => {
    await seedList(api, 'Camping', true);
    const checklists = new ChecklistsPage(page);
    await checklists.visit('/checklists');
    await checklists.checkList('Camping', { items: camping(['Tent', 'Torch', 'Map']) });

    await checklists.configureList('Camping', { untickAll: true });

    await checklists.checkList('Camping', { items: camping([]) });
    const [saved] = await api.list('checklists');
    expect(saved.items).toMatchObject([{ done: false }, { done: false }, { done: false }]);
});

// Test Description: an item and then the whole list can be removed.
test('items and lists can be deleted', { tag: '@regression' }, async ({ page, api }) => {
    await seedList(api);
    const checklists = new ChecklistsPage(page);
    await checklists.visit('/checklists');

    await checklists.configureList('Camping', { remove: ['Torch'] });
    await checklists.checkList('Camping', { items: camping([]).filter((item) => item.text !== 'Torch') });
    await checklists.configureList('Camping', { isDeleted: true });

    await checklists.checkLists({ names: [] });
    expect(await api.list('checklists')).toEqual([]);
});

// Test Description: ticks are kept after a reload and stay in their own list.
test('each list keeps its own ticks', { tag: '@regression' }, async ({ page, api }) => {
    await seedList(api);
    await seedList(api, 'Hiking');
    const checklists = new ChecklistsPage(page);
    await checklists.visit('/checklists');
    await checklists.checkLists({ names: ['Camping', 'Hiking'] });

    await checklists.configureList('Hiking', { tick: ['Map'] });
    await page.reload();

    await checklists.checkList('Hiking', { items: camping(['Map']) });
    await checklists.checkList('Camping', { items: camping([]) });
});

// Test Description: renaming keeps items; Cancel changes nothing.
test('a list can be renamed', { tag: '@regression' }, async ({ page, api }) => {
    await seedList(api, 'Camping', true);
    const checklists = new ChecklistsPage(page);
    await checklists.visit('/checklists');

    await checklists.configureList('Camping', { rename: 'Never saved', isCancelled: true });
    await checklists.checkLists({ names: ['Camping'], typedName: '' });
    await checklists.configureList('Camping', { rename: 'Summer camp' });

    await checklists.checkLists({ names: ['Summer camp'] });
    await checklists.checkList('Summer camp', { items: camping(['Tent', 'Torch', 'Map']) });
    expect(await api.list('checklists')).toMatchObject([{ name: 'Summer camp' }]);
});

// Test Description: a slow save locks the list.
test('two quick ticks are both kept', { tag: '@regression' }, async ({ page, api }) => {
    await seedList(api);
    const held = await holdRequest(page, 'PATCH', '**/api/checklists/**');
    const checklists = new ChecklistsPage(page);
    await checklists.visit('/checklists');

    await checklists.configureList('Camping', { tick: ['Tent'], isSaved: false });
    await checklists.checkList('Camping', { isLocked: true });
    held.release();
    await checklists.configureList('Camping', { tick: ['Torch'], isSaved: false });

    await checklists.checkList('Camping', { items: camping(['Tent', 'Torch']), isLocked: false });
    const [saved] = await api.list('checklists');
    expect(saved.items).toMatchObject([{ done: true }, { done: true }, { done: false }]);
});

// Test Description: someone using the keyboard stays on the item they just ticked.
test('keeps the focus on an item ticked with the keyboard', { tag: '@regression' }, async ({ page, api }) => {
    await seedList(api);
    const checklists = new ChecklistsPage(page);
    await checklists.visit('/checklists');
    const tent = checklists.selectors.item('Camping', 'Tent');

    await tent.focus();
    await page.keyboard.press('Space');
    await checklists.checkList('Camping', { items: camping(['Tent']) });
    await expect(tent).toBeEnabled();

    await expect(tent).toBeFocused();
});

// Test Description: focus moved during a save stays.
test('leaves the focus where it moved during a save', { tag: '@regression' }, async ({ page, api }) => {
    await seedList(api);
    const held = await holdRequest(page, 'PATCH', '**/api/checklists/**');
    const checklists = new ChecklistsPage(page);
    await checklists.visit('/checklists');
    const tent = checklists.selectors.item('Camping', 'Tent');

    await tent.focus();
    await page.keyboard.press('Space');
    await expect(tent).toBeDisabled();
    await checklists.selectors.nameInput.focus();
    held.release();
    await checklists.checkList('Camping', { items: camping(['Tent']) });
    await expect(tent).toBeEnabled();

    await checklists.checkLists({ isNameFocused: true });
});

// Test Description: a stale window's tick keeps new items.
test('a second window does not lose items', { tag: '@regression' }, async ({ page, context, api }) => {
    await seedList(api);
    const first = new ChecklistsPage(page);
    await first.visit('/checklists');
    await first.checkList('Camping', { items: camping([]) });
    const second = new ChecklistsPage(await context.newPage());
    await second.visit('/checklists');

    await second.configureList('Camping', { add: ['Stove'] });
    await first.configureList('Camping', { tick: ['Tent'], isSaved: false });

    await first.checkList('Camping', { items: [...camping(['Tent']), { text: 'Stove', done: false }] });
});

// Test Description: a tick and a new item are both kept.
test('keeps a change made elsewhere during a save', { tag: '@regression' }, async ({ page, context, api }) => {
    await seedList(api);
    const held = await holdRequest(page, 'PATCH', '**/api/checklists/**');
    const first = new ChecklistsPage(page);
    await first.visit('/checklists');
    const second = new ChecklistsPage(await context.newPage());
    await second.visit('/checklists');

    await first.configureList('Camping', { tick: ['Tent'], isSaved: false });
    await first.checkList('Camping', { isLocked: true });
    await second.configureList('Camping', { add: ['Stove'] });
    held.release();

    await first.checkList('Camping', { items: [...camping(['Tent']), { text: 'Stove', done: false }] });
});
