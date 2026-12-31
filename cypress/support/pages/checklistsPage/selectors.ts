const selectors = {
    page: '#pc-left, #pad-live', // Page with the heading
    error: '[data-test=error]', // What went wrong
    name: '[data-test=checklist-form] input[name=name]', // Name of a new list
    save: '[data-test=checklist-form] [data-test=save]', // "Add checklist"
    list: '[data-test=checklist]', // One checklist
    progress: '[data-test=progress]', // "x of y done"
    bar: '.bar', // Progress bar
    item: 'li', // One item of a list
    newItem: '[data-test=item-form] input[name=text]', // Text of a new item
    addItem: '[data-test=item-form] [data-test=save]', // "Add item"
    empty: '[data-test=empty]', // Message when there is no list
    delete: (name: string) => `[aria-label="Delete ${name}"]`, // Delete button, by item text or list name
    edit: (name: string) => `[aria-label="Edit ${name}"]`, // Edit button, by list name
    cancel: '[data-test=cancel]', // Cancels editing
    checkbox: 'input[type=checkbox]', // Tick of an item
    untickAll: 'button:contains("Untick all")', // Inside a list
    control: 'input, button', // Everything that can change a list
    disabled: ':disabled', // A control that cannot be used
};

export default selectors;
