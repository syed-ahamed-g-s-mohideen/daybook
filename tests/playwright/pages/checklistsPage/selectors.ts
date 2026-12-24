import type { Page } from '@playwright/test';

const selectors = (page: Page) => {
    const card = (list: string) =>
        page.locator('[data-test="checklist"]', { has: page.getByRole('heading', { name: list, exact: true }) });

    return {
        nameInput: page.locator('[data-test="checklist-form"] [name="name"]'), // new list name
        addListButton: page.locator('[data-test="checklist-form"] [data-test="save"]'), // saves the list
        card, // one checklist
        progress: (list: string) => card(list).locator('[data-test="progress"]'), // "x of y done"
        item: (list: string, text: string) => card(list).getByRole('checkbox', { name: text }), // tick box of an item
        itemInput: (list: string) => card(list).locator('[name="text"]'), // new item text
        addItemButton: (list: string) => card(list).locator('[data-test="item-form"] [data-test="save"]'), // saves the item
        untickAll: (list: string) => card(list).getByRole('button', { name: 'Untick all' }), // clears every tick
        deleteButton: (list: string, name: string) =>
            card(list).getByRole('button', { name: `Delete ${name}`, exact: true }), // removes an item or the list
    };
};

export default selectors;
