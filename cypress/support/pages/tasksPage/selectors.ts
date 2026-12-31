const selectors = {
    card: '[data-test="tasks-card"]',
    row: '[data-test="task-row"]',
    openModal: '[data-test="open-task-modal"]',
    toggle: (id: string) => `[data-test="toggle-task-${id}"]`,
    edit: (id: string) => `[data-test="edit-task-${id}"]`,
    del: (id: string) => `[data-test="del-task-${id}"]`,
};

export default selectors;
