const selectors = {
    page: '#pc-left, #pad-live', // Page with the heading
    error: '[data-test=error]', // What went wrong
    name: '[data-test=checklist-form] input[name=name]', // Name of a new list
    save: '[data-test=checklist-form] [data-test=save]', // "Add checklist"
    list: '[data-test=checklist]', // One checklist
    title: '[data-test=checklist] h3', // Its name
    progress: '[data-test=progress]', // "x of y done"
    bar: '.bar', // Progress bar
    item: 'li', // One item of a list
    newItem: '[data-test=item-form] input[name=text]', // Text of a new item
    addItem: '[data-test=item-form] [data-test=save]', // "Add item"
    empty: '[data-test=empty]', // Message when there is no list
    /**
     * Finds the delete button of an item or a list.
     * @param name - Its name, as shown.
     * @returns The selector.
     */
    delete: (name: string) => `[aria-label="Delete ${name}"]`,
    /**
     * Finds the edit button of a list.
     * @param name - Its name, as shown.
     * @returns The selector.
     */
    edit: (name: string) => `[aria-label="Edit ${name}"]`,
    cancel: '[data-test=cancel]', // Cancels editing
    ticked: 'input[type=checkbox]:checked',
    checkbox: 'input[type=checkbox]', // Tick of an item
    untickAll: 'button:contains("Untick all")', // Inside a list
    control: 'input, button', // Everything that can change a list
    controls: 'fieldset', // Locked while the list saves
    disabled: ':disabled', // A control that cannot be used
};

export default selectors;
