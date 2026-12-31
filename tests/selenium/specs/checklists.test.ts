import { ChecklistsPage } from '../pages/checklistsPage/checklistsPage';
import { useBrowser } from '../utils/hooks';

/**
 * Builds the items of the packing list as the page should show them.
 * @param ticked - Items that are ticked.
 * @returns The packing items in order, each with whether it is ticked.
 */
function packing(...ticked: string[]) {
    return ['Passport', 'Charger', 'Medicines'].map((text) => ({ text, done: ticked.includes(text) }));
}

describe('Checklists', () => {
    const browser = useBrowser();

    // Test Description: progress follows the ticks and survives a reload, the list can be reset for reuse,
    // and items and the list itself can be deleted.
    it('tracks progress, resets and deletes a checklist', async () => {
        const checklists = new ChecklistsPage(browser());

        await checklists.open();
        await checklists.addList('Packing', ['Passport', 'Charger', 'Medicines']);
        await checklists.checkLists({ names: ['Packing'] });
        await checklists.checkList('Packing', { items: packing() });

        await checklists.configureList('Packing', { tick: ['Passport'] });
        await checklists.checkList('Packing', { items: packing('Passport') });
        await checklists.configureList('Packing', { tick: ['Medicines'] });
        await checklists.checkList('Packing', { items: packing('Passport', 'Medicines') });

        await browser().navigate().refresh();
        await checklists.checkList('Packing', { items: packing('Passport', 'Medicines') });
        await checklists.configureList('Packing', { untick: ['Medicines'] });
        await checklists.checkList('Packing', { items: packing('Passport') });

        await checklists.configureList('Packing', { untickAll: true });
        await checklists.checkList('Packing', { items: packing() });
        await checklists.configureList('Packing', { remove: ['Charger'] });
        await checklists.checkList('Packing', { items: packing().filter(({ text }) => text !== 'Charger') });
        await checklists.configureList('Packing', { isDeleted: true });
        await checklists.checkLists({ names: [] });
        await browser().navigate().refresh();
        await checklists.checkLists({ names: [] });
    });
});
