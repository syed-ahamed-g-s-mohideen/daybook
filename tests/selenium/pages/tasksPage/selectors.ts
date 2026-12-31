const selectors = {
    openTasks: '[data-test="todo-open"]',
    openModal: '[data-test="open-task-modal"]',
    row: '[data-test="task-row"]',
    titles: '[data-test="task-row"] label > span > span:first-child', // Text of every task, from the top down
    parts: {
        title: 'label > span > span:first-child',
        priority: 'div > span', // Priority badge beside the buttons
        due: '[data-test="task-due"]',
    },
    /**
     * Finds the checkbox of a task.
     * @param title - Its title, as shown.
     * @returns The selector.
     */
    checkbox: (title: string) => `[data-test="task-row"]:has([aria-label="Edit ${title}"]) input[type="checkbox"]`,
    /**
     * Finds the edit or delete button of a task.
     * @param action - "Edit" or "Delete".
     * @param title - Its title, as shown.
     * @returns The selector.
     */
    button: (action: 'Edit' | 'Delete', title: string) => `[aria-label="${action} ${title}"]`,
};

export default selectors;
