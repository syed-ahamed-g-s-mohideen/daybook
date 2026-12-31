import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

/**
 * Builds the locators of the tasks page.
 * @param page - The page to look in.
 * @returns The locators.
 */
const selectors = (page: Page) => ({
    ...shellSelectors(page),
    page: page.locator('[data-test="todo-open"], [data-test="todo-done"]'), // lists of the To-do page
    rows: page.locator('[data-test="task-row"]'), // visible task rows
    /**
     * Finds the row of a task.
     * @param title - Its title, as shown.
     * @returns The locator.
     */
    row: (title: string) =>
        page.locator('[data-test="task-row"]', {
            has: page.getByRole('button', { name: `Edit ${title}`, exact: true }),
        }), // one task row
    title: 'label > span > span:first-child', // text of a task
    priority: 'div > span', // priority badge beside the buttons
    due: '[data-test="task-due"]', // due line of a task
    checkbox: 'input[type="checkbox"]', // done toggle
    openModal: page.locator('[data-test="open-task-modal"]'), // + Task button
    /**
     * Finds the edit button of a task.
     * @param title - Its title, as shown.
     * @returns The locator.
     */
    editButton: (title: string) => page.getByRole('button', { name: `Edit ${title}`, exact: true }),
    /**
     * Finds the delete button of a task.
     * @param title - Its title, as shown.
     * @returns The locator.
     */
    deleteButton: (title: string) => page.getByRole('button', { name: `Delete ${title}`, exact: true }),
});

export default selectors;
