import { ChecklistsPage } from '../pages/checklistsPage/checklistsPage';
import { useBrowser } from '../utils/hooks';

describe('Checklists', () => {
    const browser = useBrowser();

    // Test Description: progress follows the ticks and survives a reload, the list can be reset for reuse,
    // and items and the list itself can be deleted.
    it('tracks progress, resets and deletes a checklist', async () => {
        const checklists = new ChecklistsPage(browser());

        await checklists.open();
        await checklists.addChecklist('Packing');
        await checklists.addItem('Packing', 'Passport');
        await checklists.addItem('Packing', 'Charger');
        await checklists.addItem('Packing', 'Medicines');
        await checklists.verifyList('Packing', '0 of 3 done', ['[ ] Passport', '[ ] Charger', '[ ] Medicines']);

        // Each tick is waited for: a second one sent before the first is saved would undo it.
        await checklists.tick('Packing', 'Passport');
        await checklists.verifyList('Packing', '1 of 3 done', ['[x] Passport', '[ ] Charger', '[ ] Medicines']);
        await checklists.tick('Packing', 'Medicines');
        await checklists.verifyList('Packing', '2 of 3 done', ['[x] Passport', '[ ] Charger', '[x] Medicines']);

        await browser().navigate().refresh();
        await checklists.verifyList('Packing', '2 of 3 done', ['[x] Passport', '[ ] Charger', '[x] Medicines']);

        await checklists.untickAll('Packing');
        await checklists.verifyList('Packing', '0 of 3 done', ['[ ] Passport', '[ ] Charger', '[ ] Medicines']);
        await checklists.deleteItem('Packing', 'Charger');
        await checklists.verifyList('Packing', '0 of 2 done', ['[ ] Passport', '[ ] Medicines']);
        await checklists.deleteChecklist('Packing');
        await checklists.verifyNoChecklists();
    });
});
