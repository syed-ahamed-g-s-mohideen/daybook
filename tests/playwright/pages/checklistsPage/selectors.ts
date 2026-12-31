import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

/**
 * Builds the locators of the checklists page.
 * @param page - The page to look in.
 * @returns The locators.
 */
const selectors = (page: Page) => {
    /**
     * Finds the card of a list by its title.
     * @param list - Title of the list.
     * @returns The locator.
     */
    const card = (list: string) =>
        page.locator('[data-test="checklist"]', { has: page.getByRole('heading', { name: list, exact: true }) });

    return {
        ...shellSelectors(page),
        nameInput: page.locator('[data-test="checklist-form"] [name="name"]'), // name of a new list
        saveList: page.locator('[data-test="checklist-form"] [data-test="save"]'), // "Add checklist"
        cancel: page.locator('[data-test="checklist-form"] [data-test="cancel"]'), // ends renaming
        lists: page.locator('[data-test="checklist"]'),
        titles: page.locator('[data-test="checklist"] h3'),
        empty: page.locator('[data-test="empty"]'), // message when there is no list
        card, // one checklist
        progress: '[data-test="progress"]', // "x of y done"
        bar: '.bar', // progress bar
        itemRows: 'li', // one item of a list
        newItem: '[data-test="item-form"] [name="text"]', // text of a new item
        addItem: '[data-test="item-form"] [data-test="save"]', // "Add item"
        control: 'input, button', // everything that can change a list
        /**
         * Finds the checkbox of an item of a list.
         * @param list - Title of the list.
         * @param text - Text of the item.
         * @returns The locator.
         */
        item: (list: string, text: string) => card(list).getByRole('checkbox', { name: text, exact: true }),
        /**
         * Finds the button that unticks every item of a list.
         * @param list - Title of the list.
         * @returns The locator.
         */
        untickAll: (list: string) => card(list).getByRole('button', { name: 'Untick all' }),
        /**
         * Finds the delete button of an item or a list.
         * @param name - Its name, as shown.
         * @returns The locator.
         */
        remove: (name: string) => page.getByRole('button', { name: `Delete ${name}`, exact: true }),
        /**
         * Finds the edit button of a list.
         * @param name - Its name, as shown.
         * @returns The locator.
         */
        edit: (name: string) => page.getByRole('button', { name: `Edit ${name}`, exact: true }),
    };
};

export default selectors;
