import { By, type WebElement } from 'selenium-webdriver';
import { BASE_URL } from '../../utils/browser';
import { click, contentsOf, fill, verifyShows, visible, waitFor, waitGone } from '../../utils/element';
import { BookShell } from '../bookShell/bookShell';
import selectors from './selectors';

type ListChanges = {
    add?: string[];
    tick?: string[];
    untick?: string[];
    remove?: string[];
    untickAll?: boolean;
    isDeleted?: boolean;
};

type Item = { text: string; done: boolean };

/**
 * Lists that can be ticked off and used again. A list is always named by its title.
 */
export class ChecklistsPage extends BookShell {
    /**
     * Opens the page.
     */
    async open() {
        await this.driver.get(`${BASE_URL}/#/checklists`);
        await visible(this.driver, selectors.name);
    }

    /**
     * Adds a checklist with its items, and waits until each is saved.
     * @param name - Title of the list.
     * @param items - Items to add to it, in order.
     * @example await checklists.addList('Packing', ['Passport', 'Charger']);
     */
    async addList(name: string, items: string[] = []) {
        await fill(this.driver, selectors.name, name);
        await click(this.driver, selectors.save);
        await this.card(name);
        await this.configureList(name, { add: items });
    }

    /**
     * Changes one list. Each change is waited for, and what is left out stays as it is.
     * @param name - Title of the list.
     * @param changes - What to change, applied in the order below.
     * @param changes.add - Items to add.
     * @param changes.tick - Items to tick, which must not be ticked yet.
     * @param changes.untick - Items to untick, which must be ticked.
     * @param changes.remove - Items to delete.
     * @param changes.untickAll - Presses "Untick all".
     * @param changes.isDeleted - Deletes the whole list.
     * @example await checklists.configureList('Packing', { tick: ['Passport'] });
     */
    async configureList(name: string, changes: ListChanges) {
        const { add = [], tick = [], untick = [], remove = [] } = changes;

        for (const text of add) {
            const card = await this.card(name);

            await card.findElement(By.css(selectors.item)).sendKeys(text);
            await card.findElement(By.css(selectors.addItem)).click();
            await this.box(name, text);
        }
        for (const text of tick) await this.setDone(name, text, true);
        for (const text of untick) await this.setDone(name, text, false);
        for (const text of remove) {
            await click(this.driver, selectors.remove(text));
            await waitGone(this.driver, selectors.remove(text));
        }
        if (changes.untickAll) {
            const card = await this.card(name);

            await card.findElement(By.xpath(selectors.untickAll)).click();
            await waitFor(
                this.driver,
                async () => (await this.card(name)).findElements(By.css('input:checked')).then(({ length }) => !length),
                `"${name}" still has a ticked item`,
            );
        }
        if (changes.isDeleted) {
            await click(this.driver, selectors.remove(name));
            await waitGone(this.driver, selectors.remove(name));
        }
    }

    /**
     * Checks which lists the page holds. Without any, the page says so.
     * @param expected - What the page should hold.
     * @param expected.names - Titles of the lists, in the order of the document. An empty array means no list.
     * @example await checklists.checkLists({ names: [] });
     */
    async checkLists({ names }: { names: string[] }) {
        const titles = `${selectors.checklist} ${selectors.title}`;
        const notice = names.length === 0 ? ['No checklists yet.'] : [];

        await verifyShows(this.driver, () => contentsOf(this.driver, titles), names);
        await verifyShows(this.driver, () => contentsOf(this.driver, selectors.empty), notice);
    }

    /**
     * Checks one list: every item from the top down, whether it is ticked, and the line that counts the ticked ones.
     * @param name - Title of the list.
     * @param expected - What the card should hold.
     * @param expected.items - Every item and whether it is ticked.
     * @example await checklists.checkList('Packing', { items: [{ text: 'Passport', done: true }] });
     */
    async checkList(name: string, { items }: { items: Item[] }) {
        const done = items.filter((item) => item.done).length;
        /**
         * Reads the items of the list as they are now.
         * @returns The items.
         */
        const read = async () => {
            const card = await this.card(name);
            const rows = await card.findElements(By.css('li'));
            const shown = rows.map(async (row) => ({
                text: await row.getAttribute('textContent'),
                done: await row.findElement(By.css('input')).isSelected(),
            }));
            const progress = await card.findElement(By.css(selectors.progress)).getAttribute('textContent');

            return { progress, items: await Promise.all(shown) };
        };

        await verifyShows(this.driver, read, { progress: `${done} of ${items.length} done`, items });
    }

    /**
     * Ticks or unticks an item and waits for the box to follow.
     * @param name - Title of the list.
     * @param text - Text of the item.
     * @param isDone - What the box should become.
     */
    private async setDone(name: string, text: string, isDone: boolean) {
        /**
         * Reads whether the item is ticked.
         * @returns True when it is.
         */
        const isTicked = async () => (await this.box(name, text)).isSelected();

        await verifyShows(this.driver, isTicked, !isDone);
        await (await this.box(name, text)).click();
        await verifyShows(this.driver, isTicked, isDone);
    }

    /**
     * Finds the card of a list by its title.
     * @param name - Title of the list.
     * @returns The card.
     */
    private card(name: string) {
        return waitFor<WebElement>(
            this.driver,
            async () => {
                for (const card of await this.driver.findElements(By.css(selectors.checklist))) {
                    const title = await card.findElement(By.css(selectors.title)).getAttribute('textContent');

                    if (title === name) return card;
                }
                return undefined;
            },
            `There is no list "${name}"`,
        );
    }

    /**
     * Finds the tick box of an item.
     * @param name - Title of the list.
     * @param text - Text of the item.
     * @returns The box.
     */
    private box(name: string, text: string) {
        return waitFor<WebElement>(
            this.driver,
            async () => (await (await this.card(name)).findElements(By.xpath(selectors.checkbox(text))))[0],
            `"${name}" has no item "${text}"`,
        );
    }
}
