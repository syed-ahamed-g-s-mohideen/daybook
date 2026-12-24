const selectors = {
    title: '[data-test=task-form] input[name=title]', // Task title
    priorityOption: '[data-test=task-form] select[name=priority] option', // low, normal, high
    save: '[data-test=task-form] [data-test=save]', // "Add task"
    filter: '[data-test=tasks] button[aria-pressed]', // All, Open, Done
    task: '[data-test=task]', // Title and priority
    checkbox: 'input[type=checkbox]', // Inside a row
    remove: '[data-test=delete]', // Inside a row
};

export default selectors;
