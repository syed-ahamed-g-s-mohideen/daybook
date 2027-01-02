import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import selectors from './selectors';

type ListChanges = {
    add?: string[];
    tick?: string[];
    untick?: string[];
    remove?: string[];
    rename?: string;
    isCancelled?: boolean;
    untickAll?: boolean;
    isDeleted?: boolean;
    isSaved?: boolean;
};

type ListExpectations = {
    items?: { text: string; done: boolean }[];
    missing?: string[];
    isLocked?: boolean;
    typedItem?: string;
};

type ListsExpectations = { names?: string[]; typedName?: string; isNameFocused?: boolean };

/**
 * Page object of the checklists, named by title.
 */
export class ChecklistsPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    /**
     * Binds the checklists page to a browser page.
     * @param page - Page that shows the book.
     */
    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    /**
     * Adds a list and then its items.
     * @param name - Title of the list.
     * @param items - Texts of its items.
     * @param options - What to expect.
     * @param options.isSaved - False when the app is expected to refuse the name.
     * @example await checklistsPage.addList('Packing', ['Passport']);
     */
    async addList(name: string, items: string[] = [], { isSaved = true }: { isSaved?: boolean } = {}) {
        await this.selectors.nameInput.fill(name);
        await this.selectors.saveList.click();
        if (!isSaved) return;

        // A page of the notebook turns to the new list, so the form it was written on is turned back to.
        await expect(this.selectors.card(name)).toBeVisible();
        await this.reveal(this.selectors.nameInput);
        await expect(this.selectors.nameInput).toHaveValue('');
        await this.reveal(this.selectors.card(name));
        await this.configureList(name, { add: items });
    }

    /**
     * Changes one list.
     * @param name - Title of the list.
     * @param changes - What to change. A change that is left out is not made.
     * @param changes.add - Texts of new items.
     * @param changes.tick - Items to tick.
     * @param changes.untick - Items to untick.
     * @param changes.remove - Items to delete.
     * @param changes.rename - New title, given in the name field above the lists.
     * @param changes.isCancelled - Cancels the new title.
     * @param changes.untickAll - Presses "Untick all".
     * @param changes.isDeleted - Deletes the whole list.
     * @param changes.isSaved - False when the save is held or refused.
     * @example await checklistsPage.configureList('Packing', { add: ['Charger'], tick: ['Charger'] });
     */
    async configureList(name: string, changes: ListChanges) {
        const { add = [], tick = [], untick = [], remove = [], rename, isCancelled, isSaved = true } = changes;
        const card = this.selectors.card(name);

        for (const text of add) {
            await card.locator(this.selectors.newItem).fill(text);
            await card.locator(this.selectors.addItem).click();
            if (isSaved) {
                await expect(card.locator(this.selectors.newItem)).toHaveValue('');
                await expect(this.selectors.item(name, text)).toBeVisible();
            }
        }
        for (const text of tick) await this.setDone(name, text, { isDone: true, isSaved });
        for (const text of untick) await this.setDone(name, text, { isDone: false, isSaved });
        for (const text of remove) {
            await this.selectors.remove(text).click();
            if (isSaved) await expect(this.selectors.item(name, text)).toHaveCount(0);
        }
        if (changes.untickAll) {
            await this.selectors.untickAll(name).click();
            if (isSaved) await expect(card.getByRole('checkbox', { checked: true })).toHaveCount(0);
        }
        if (rename !== undefined) await this.renameList(name, rename, { isCancelled, isSaved });
        if (changes.isDeleted) {
            await this.selectors.remove(name).click();
            if (isSaved) await expect(card).toHaveCount(0);
        }
    }

    /**
     * Checks which lists the page holds, and the name field.
     * @param expected - Only what is given is checked.
     * @param expected.names - List titles in order; empty for none.
     * @param expected.typedName - What the name field holds.
     * @param expected.isNameFocused - Whether the keyboard is in the name field.
     * @example await checklists.checkLists({ names: [] });
     */
    async checkLists({ names, typedName, isNameFocused }: ListsExpectations) {
        if (names) await expect(this.selectors.titles).toHaveText(names);
        if (names?.length === 0) await expect(this.selectors.empty).toHaveText('No checklists yet.');
        if (typedName !== undefined) await expect(this.selectors.nameInput).toHaveValue(typedName);
        if (isNameFocused) await expect(this.selectors.nameInput).toBeFocused();
    }

    /**
     * Checks one list, its ticks and progress.
     * @param name - Title of the list.
     * @param expected - Only what is given is checked.
     * @param expected.items - Every item from the top down, and whether it is ticked.
     * @param expected.missing - Texts of items that the card must not hold.
     * @param expected.isLocked - Whether every control of the list is disabled.
     * @param expected.typedItem - What the field for a new item holds.
     * @example await checklists.checkList('Trip', { items: [{ text: 'Passport', done: true }] });
     */
    async checkList(name: string, { items, missing, isLocked, typedItem }: ListExpectations) {
        const card = this.selectors.card(name);

        if (items) {
            const done = items.filter((item) => item.done).length;
            const width = items.length ? (100 * done) / items.length : 0;

            await expect(card.locator(this.selectors.progress)).toHaveText(`${done} of ${items.length} done`);
            // Engines print different numbers of decimals.
            const shown = new RegExp(`width: ${Math.floor(width * 100) / 100}\\d*%`);

            await expect(card.locator(this.selectors.bar)).toHaveAttribute('style', shown);
            await expect(card.locator(this.selectors.itemRows)).toHaveText(items.map((item) => item.text));
            for (const item of items) {
                await expect(this.selectors.item(name, item.text)).toBeChecked({ checked: item.done });
            }
        }
        for (const text of missing ?? []) await expect(this.selectors.item(name, text)).toHaveCount(0);
        if (isLocked !== undefined) {
            await expect(card.locator(this.selectors.control)).not.toHaveCount(0);
            for (const control of await card.locator(this.selectors.control).all()) {
                await expect(control).toBeEnabled({ enabled: !isLocked });
            }
        }
        if (typedItem !== undefined) await expect(card.locator(this.selectors.newItem)).toHaveValue(typedItem);
    }

    /**
     * Ticks or unticks an item and waits for the box to follow.
     * @param name - Title of the list.
     * @param text - Text of the item.
     * @param change - What to do.
     * @param change.isDone - Whether it should be ticked afterwards.
     * @param change.isSaved - False to press without waiting for the box.
     */
    private async setDone(name: string, text: string, { isDone, isSaved }: { isDone: boolean; isSaved: boolean }) {
        const box = this.selectors.item(name, text);
        await expect(box).toBeChecked({ checked: !isDone });
        await box.click();
        if (isSaved) await expect(box).toBeChecked({ checked: isDone });
    }

    /**
     * Renames a list, or starts and cancels.
     * @param name - Title of the list.
     * @param title - Title to type.
     * @param finish - How to finish.
     * @param finish.isCancelled - Presses "Cancel".
     * @param finish.isSaved - False to save without waiting for the new title.
     */
    private async renameList(name: string, title: string, { isCancelled = false, isSaved = true }) {
        await this.selectors.edit(name).click();
        await expect(this.selectors.nameInput).toHaveValue(name);
        await this.selectors.nameInput.fill(title);

        if (isCancelled) {
            await this.selectors.cancel.click();
            await expect(this.selectors.nameInput).toHaveValue('');
        } else {
            await this.selectors.saveList.click();
            if (isSaved) await expect(this.selectors.card(title)).toBeVisible();
        }
    }
}
