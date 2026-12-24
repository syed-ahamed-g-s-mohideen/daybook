import type { Page } from '@playwright/test';

const selectors = (page: Page) => {
    const note = (title: string) =>
        page.locator('[data-test="note"]', { has: page.getByRole('heading', { name: title, exact: true }) });

    return {
        error: page.locator('[data-test="error"]'), // failure banner
        editorHeading: page.locator('[data-test="note-editor"] h2'), // "New note" or "Edit note"
        titleInput: page.locator('[data-test="note-form"] [name="title"]'), // note title
        bodyInput: page.locator('[data-test="note-form"] [name="body"]'), // note text
        saveButton: page.locator('[data-test="note-form"] [data-test="save"]'), // adds or saves
        search: page.locator('[data-test="search"]'), // filters the notes
        titles: page.locator('[data-test="note"] h2'), // titles in the order shown
        note, // one note
        pin: (title: string) => note(title).getByRole('button', { name: 'Pin', exact: true }), // moves it to the top
        unpin: (title: string) => note(title).getByRole('button', { name: 'Unpin' }), // releases it
        edit: (title: string) => note(title).getByRole('button', { name: 'Edit' }), // loads it in the editor
        deleteButton: (title: string) => note(title).getByRole('button', { name: `Delete ${title}` }), // removes it
        empty: page.locator('[data-test="empty"]'), // nothing to show
    };
};

export default selectors;
