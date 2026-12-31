const selectors = {
    page: '[data-test="todo-open"], [data-test="todo-done"]',
    filter: (name: string) => `[data-test="todo-filter-${name}"]`,
    due: '[data-test="task-due"]',
    row: '[data-test="task-row"]',
    openModal: '[data-test="open-task-modal"]',
    toggle: (id: string) => `[data-test="toggle-task-${id}"]`,
    edit: (id: string) => `[data-test="edit-task-${id}"]`,
    del: (id: string) => `[data-test="del-task-${id}"]`,
};

export default selectors;
