import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

const selectors = (page: Page) => ({
    ...shellSelectors(page),
    openTasks: page.locator('[data-test="todo-open"]'), // open tasks on the To-do page
    rows: page.locator('[data-test="task-row"]'), // visible task rows
    row: (title: string) => page.locator('[data-test="task-row"]', { hasText: title }), // one task row
    checkbox: (title: string) => page.locator('[data-test="task-row"]', { hasText: title }).getByRole('checkbox'), // done toggle
    openModal: page.locator('[data-test="open-task-modal"]'), // + Task button
    editButton: (title: string) =>
        page.locator('[data-test="task-row"]', { hasText: title }).getByRole('button', { name: `Edit ${title}` }), // opens Edit Task modal
    deleteButton: (title: string) =>
        page.locator('[data-test="task-row"]', { hasText: title }).getByRole('button', { name: `Delete ${title}` }), // removes the task
    titleInput: page.locator('[data-test="task-title"]'), // title input inside BookModal
});

export default selectors;
