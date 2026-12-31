const selectors = {
    page: '[data-test="todo-open"], [data-test="todo-done"]',
    /**
     * Finds the button that narrows the task lists.
     * @param name - Its name, as shown.
     * @returns The selector.
     */
    filter: (name: string) => `[data-test="todo-filter-${name}"]`,
    due: '[data-test="task-due"]',
    row: '[data-test="task-row"]',
    title: 'label > span > span:first-child', // Text of the task
    priority: 'div > span', // Priority badge beside the buttons
    checkbox: 'input[type="checkbox"]',
    openModal: '[data-test="open-task-modal"]',
    /**
     * Finds the edit button of a task.
     * @param title - Its title, as shown.
     * @returns The selector.
     */
    edit: (title: string) => `[data-test="task-row"] [aria-label="Edit ${title}"]`,
    /**
     * Finds the delete button of a task.
     * @param title - Its title, as shown.
     * @returns The selector.
     */
    del: (title: string) => `[data-test="task-row"] [aria-label="Delete ${title}"]`,
};

export default selectors;
