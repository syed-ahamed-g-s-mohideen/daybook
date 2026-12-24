import { By, type WebDriver, type WebElement } from 'selenium-webdriver';
import { BASE_URL } from '../../utils/browser';
import { click, fill, textsOf, verifyShows, visible, waitFor, withText } from '../../utils/element';
import selectors from './selectors';

/** Lists that can be ticked off and used again. */
export class ChecklistsPage {
    /** @param driver - The browser. */
    constructor(private readonly driver: WebDriver) {}

    /** Goes to the checklists page. */
    async open() {
        await this.driver.get(`${BASE_URL}/#/checklists`);
        await visible(this.driver, selectors.name);
    }

    /** @param name - Checklist name. */
    async addChecklist(name: string) {
        await fill(this.driver, selectors.name, name);
        await click(this.driver, selectors.save);
        await this.card(name);
    }

    /**
     * @param list - Name of the checklist.
     * @param text - Item to add.
     */
    async addItem(list: string, text: string) {
        const card = await this.card(list);

        await card.findElement(By.css(selectors.item)).sendKeys(text);
        await card.findElement(By.css(selectors.addItem)).click();
        await this.row(list, text);
    }

    /**
     * @param list - Name of the checklist.
     * @param text - Item whose box to click.
     */
    async tick(list: string, text: string) {
        const row = await this.row(list, text);

        await row.findElement(By.css(selectors.checkbox)).click();
    }

    /**
     * @param list - Name of the checklist.
     * @param text - Item to delete.
     */
    async deleteItem(list: string, text: string) {
        const row = await this.row(list, text);

        await row.findElement(By.css(selectors.remove)).click();
    }

    /** @param list - Checklist to start again. */
    async untickAll(list: string) {
        const card = await this.card(list);

        await card.findElement(By.xpath(selectors.untickAll)).click();
    }

    /** @param list - Checklist to delete. */
    async deleteChecklist(list: string) {
        const card = await this.card(list);

        await card.findElement(By.css(selectors.removeList)).click();
    }

    /**
     * @param list - Name of the checklist.
     * @param progress - Progress line, such as "1 of 2 done".
     * @param items - Every item in order, written "[x] Passport" when ticked and "[ ] Passport" when not.
     */
    async verifyList(list: string, progress: string, items: string[]) {
        const read = async () => {
            const card = await this.card(list);
            const rows = await card.findElements(By.css(selectors.itemRow));
            const progressLine = await textsOf(card, selectors.progress);
            const shown = rows.map(async (row) => {
                const done = await row.findElement(By.css(selectors.checkbox)).isSelected();

                return `[${done ? 'x' : ' '}] ${await row.getText()}`;
            });

            return { progress: progressLine, items: await Promise.all(shown) };
        };

        await verifyShows(this.driver, read, { progress: [progress], items });
    }

    /** Checks that no checklist is left. */
    async verifyNoChecklists() {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.checklist), []);
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.empty), ['No checklists yet.']);
    }

    /**
     * @param name - Checklist name.
     * @returns The checklist's card.
     */
    private card(name: string) {
        return withText(this.driver, selectors.checklist, name);
    }

    /**
     * @param list - Name of the checklist.
     * @param text - Item text.
     * @returns The item's row.
     */
    private row(list: string, text: string) {
        return waitFor<WebElement>(
            this.driver,
            async () => {
                const card = await this.card(list);

                for (const row of await card.findElements(By.css(selectors.itemRow))) {
                    if ((await row.getText()).trim() === text) return row;
                }
                return undefined;
            },
            `"${list}" has no item "${text}"`,
        );
    }
}
