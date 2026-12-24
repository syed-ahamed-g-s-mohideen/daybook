import type { Page } from '@playwright/test';

const selectors = (page: Page) => ({
    error: page.locator('[data-test="error"]'), // failure banner
    titleInput: page.locator('[data-test="task-form"] [name="title"]'), // task title
    dueInput: page.locator('[data-test="task-form"] [name="due"]'), // due date
    prioritySelect: page.locator('[data-test="task-form"] [name="priority"]'), // low, normal or high
    addButton: page.locator('[data-test="task-form"] [data-test="save"]'), // saves the task
    filter: (name: string) => page.locator('[data-test="tasks"]').getByRole('button', { name, exact: true }), // All, Open or Done
    rows: page.locator('[data-test="task"]'), // one row per task
    row: (title: string) => page.locator('[data-test="task"]', { hasText: title }), // the row of one task
    checkbox: (title: string) => page.locator('[data-test="task"]').getByRole('checkbox', { name: title }), // done or not
    deleteButton: (title: string) => page.getByRole('button', { name: `Delete ${title}`, exact: true }), // removes it
    empty: page.locator('[data-test="tasks"] [data-test="empty"]'), // nothing to show
});

export default selectors;
