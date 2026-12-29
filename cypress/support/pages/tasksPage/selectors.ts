const selectors = {
    title: '[data-test=title]', // Page heading
    error: '[data-test=error]', // What went wrong
    taskTitle: '[data-test=task-form] input[name=title]', // Title of a new task
    due: '[data-test=task-form] input[name=due]', // Due date
    priority: '[data-test=task-form] select[name=priority]', // Priority
    save: '[data-test=task-form] [data-test=save]', // "Add task"
    row: '[data-test=task]', // One task
    empty: '[data-test=empty]', // Message of an empty list
    delete: (name: string) => `[aria-label="Delete ${name}"]`, // Delete button, by task title
    edit: (name: string) => `[aria-label="Edit ${name}"]`, // Edit button, by task title
    cancel: '[data-test=cancel]', // Cancels editing
    checkbox: 'input[type=checkbox]', // Tick of a task
    rowTitle: 'label span', // Title inside a task
    filter: '[data-test=tasks] button', // "All", "Open" and "Done"
};

export default selectors;
