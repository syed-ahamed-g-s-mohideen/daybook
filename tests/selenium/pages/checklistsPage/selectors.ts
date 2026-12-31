const selectors = {
    name: '[data-test=checklist-form] input[name=name]', // Checklist name
    save: '[data-test=checklist-form] [data-test=save]', // "Add checklist"
    checklist: '[data-test=checklist]', // One card for each checklist
    item: '[data-test=item-form] input[name=text]', // New item, inside a card
    addItem: '[data-test=item-form] [data-test=save]', // "Add item", inside a card
    itemRow: 'li', // Inside a card
    checkbox: 'input[type=checkbox]', // Inside an item row
    remove: '[data-test=delete]', // Inside an item row
    progress: '[data-test=progress]', // "0 of 1 done", inside a card
    untickAll: './/button[.="Untick all"]', // XPath, inside a card
    removeList: ':scope > fieldset > div > [data-test=delete]', // The card's own delete, not an item's
    empty: '[data-test=empty]', // "No checklists yet."
};

export default selectors;
