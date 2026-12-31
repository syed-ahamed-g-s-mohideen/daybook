const selectors = {
    name: '[data-test=checklist-form] input[name=name]', // Checklist name
    save: '[data-test=checklist-form] [data-test=save]', // "Add checklist"
    checklist: '[data-test=checklist]', // One card for each checklist
    title: 'h3', // Name of a card
    item: '[data-test=item-form] input[name=text]', // New item, inside a card
    addItem: '[data-test=item-form] [data-test=save]', // "Add item", inside a card
    progress: '[data-test=progress]', // "0 of 1 done", inside a card
    untickAll: './/button[.="Untick all"]', // XPath, inside a card
    /**
     * Finds the checkbox of an item, as an XPath inside its card.
     * @param text - Text of the item.
     * @returns The selector.
     */
    checkbox: (text: string) => `.//li[.//*[@aria-label="Delete ${text}"]]//input[@type="checkbox"]`,
    /**
     * Finds the delete button of an item or a list.
     * @param name - Its name, as shown.
     * @returns The selector.
     */
    remove: (name: string) => `[aria-label="Delete ${name}"]`,
    empty: '[data-test=empty]', // "No checklists yet."
};

export default selectors;
