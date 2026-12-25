import { ChecklistsPage } from '@pw/pages/checklistsPage/checklistsPage';
import type { Api } from '@pw/utils/api';
import { expect, test } from '@pw/fixtures/test';

const seedList = async (api: Api, name = 'Camping', done = false) => {
    const items = ['Tent', 'Torch', 'Map'].map((text, index) => ({ id: `i${index}`, text, done }));

    await api.add('checklists', { name, items });
};

// Test Description: a new list takes items and counts the ticked ones.
test('a checklist can be made and ticked off', { tag: '@smoke' }, async ({ page }) => {
    const checklists = new ChecklistsPage(page);
    await checklists.open();

    await checklists.addList('Gym bag');
    await checklists.addItem('Gym bag', 'Towel');
    await checklists.verifyProgress('Gym bag', 0, 1);
    await checklists.addItem('Gym bag', 'Shoes');
    await checklists.verifyProgress('Gym bag', 0, 2);
    await checklists.toggle('Gym bag', 'Towel');

    await checklists.verifyProgress('Gym bag', 1, 2);
    await expect(checklists.selectors.item('Gym bag', 'Towel')).toBeChecked();
});

// Test Description: a finished list can be cleared to use again.
test('every tick can be cleared', { tag: '@regression' }, async ({ page, api }) => {
    await seedList(api, 'Camping', true);
    const checklists = new ChecklistsPage(page);
    await checklists.open();
    await checklists.verifyProgress('Camping', 3, 3);

    await checklists.untickAll('Camping');

    await checklists.verifyProgress('Camping', 0, 3);
    const [saved] = await api.list('checklists');
    expect(saved.items).toMatchObject([{ done: false }, { done: false }, { done: false }]);
});

// Test Description: an item and then the whole list can be removed.
test('items and lists can be deleted', { tag: '@regression' }, async ({ page, api }) => {
    await seedList(api);
    const checklists = new ChecklistsPage(page);
    await checklists.open();

    await checklists.remove('Camping', 'Torch');
    await checklists.verifyProgress('Camping', 0, 2);
    await checklists.remove('Camping', 'Camping');

    await expect(checklists.selectors.card('Camping')).toBeHidden();
    expect(await api.list('checklists')).toEqual([]);
});

// Test Description: ticks are kept after a reload and stay in their own list.
test('each list keeps its own ticks', { tag: '@regression' }, async ({ page, api }) => {
    await seedList(api);
    await seedList(api, 'Hiking');
    const checklists = new ChecklistsPage(page);
    await checklists.open();

    await checklists.toggle('Hiking', 'Map');
    await checklists.verifyProgress('Hiking', 1, 3);
    await page.reload();

    await expect(checklists.selectors.item('Hiking', 'Map')).toBeChecked();
    await checklists.verifyProgress('Camping', 0, 3);
});

// Test Description: while a slow save is running the list is locked, so a second tick cannot undo the first.
test('two quick ticks are both kept', { tag: '@regression' }, async ({ page, api }) => {
    await seedList(api);
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/api/checklists/**', async (route) => {
        await released;
        await route.continue();
    });
    const checklists = new ChecklistsPage(page);
    await checklists.open();

    await checklists.toggle('Camping', 'Tent');
    await expect(checklists.selectors.item('Camping', 'Torch')).toBeDisabled();
    await expect(checklists.selectors.untickAll('Camping')).toBeDisabled();
    release();
    await checklists.toggle('Camping', 'Torch');

    await checklists.verifyProgress('Camping', 2, 3);
    const [saved] = await api.list('checklists');
    expect(saved.items).toMatchObject([{ done: true }, { done: true }, { done: false }]);
});

// Test Description: someone using the keyboard stays on the item they just ticked.
test('keeps the focus on an item ticked with the keyboard', { tag: '@regression' }, async ({ page, api }) => {
    await seedList(api);
    const checklists = new ChecklistsPage(page);
    await checklists.open();
    const tent = checklists.selectors.item('Camping', 'Tent');

    await tent.focus();
    await page.keyboard.press('Space');
    await checklists.verifyProgress('Camping', 1, 3);
    await expect(tent).toBeEnabled();

    await expect(tent).toBeFocused();
});

// Test Description: someone who has moved on to another field while a tick is saving is left there.
test('leaves the focus where it moved during a save', { tag: '@regression' }, async ({ page, api }) => {
    await seedList(api);
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/api/checklists/**', async (route) => {
        await released;
        await route.continue();
    });
    const checklists = new ChecklistsPage(page);
    await checklists.open();
    const tent = checklists.selectors.item('Camping', 'Tent');

    await tent.focus();
    await page.keyboard.press('Space');
    await expect(tent).toBeDisabled();
    await checklists.selectors.nameInput.focus();
    release();
    await checklists.verifyProgress('Camping', 1, 3);
    await expect(tent).toBeEnabled();

    await expect(checklists.selectors.nameInput).toBeFocused();
});

// Test Description: a tick in a window that has not reloaded keeps what another window added.
test('a second window does not lose items', { tag: '@regression' }, async ({ page, context, api }) => {
    await seedList(api);
    const first = new ChecklistsPage(page);
    await first.open();
    await first.verifyProgress('Camping', 0, 3);
    const second = new ChecklistsPage(await context.newPage());
    await second.open();

    await second.addItem('Camping', 'Stove');
    await second.verifyProgress('Camping', 0, 4);
    await first.toggle('Camping', 'Tent');

    await first.verifyProgress('Camping', 1, 4);
    await expect(first.selectors.item('Camping', 'Stove')).toBeVisible();
});

// Test Description: an item another window adds while a tick is still being saved is kept, and so is the tick.
test('keeps a change made elsewhere during a save', { tag: '@regression' }, async ({ page, context, api }) => {
    await seedList(api);
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/api/checklists/**', async (route) => {
        await released;
        await route.continue();
    });
    const first = new ChecklistsPage(page);
    await first.open();
    const second = new ChecklistsPage(await context.newPage());
    await second.open();

    await first.toggle('Camping', 'Tent');
    await expect(first.selectors.item('Camping', 'Torch')).toBeDisabled();
    await second.addItem('Camping', 'Stove');
    await second.verifyProgress('Camping', 0, 4);
    release();

    await first.verifyProgress('Camping', 1, 4);
    await expect(first.selectors.item('Camping', 'Stove')).toBeVisible();
});
