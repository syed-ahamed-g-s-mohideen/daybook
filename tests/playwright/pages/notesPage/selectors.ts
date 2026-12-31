import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

/**
 * Builds the locators of the notes page.
 * @param page - The page to look in.
 * @returns The locators.
 */
const selectors = (page: Page) => {
    /**
     * Finds a note by its title.
     * @param title - Its title, as shown.
     * @returns The locator.
     */
    const note = (title: string) =>
        page.locator('[data-test="sticky-note"]', {
            has: page.getByRole('button', { name: `Pin ${title}`, exact: true }),
        });
    const zone = {
        pinned: page.locator('[data-test="pinned-notes-zone"]'),
        all: page.locator('[data-test="all-notes-zone"]'),
    };

    return {
        ...shellSelectors(page),
        zone,
        note,
        openNoteModal: page.locator('[data-test="open-note-modal"]'),
        search: page.locator('[data-test="note-search"]'),
        stickyNotes: '[data-test="sticky-note"]',
        title: 'h4',
        body: '.sticker-body',
        /**
         * Finds the button that pins or unpins a note.
         * @param title - Its title, as shown.
         * @returns The locator.
         */
        pin: (title: string) => page.getByRole('button', { name: `Pin ${title}`, exact: true }),
        /**
         * Finds the edit button of a note.
         * @param title - Its title, as shown.
         * @returns The locator.
         */
        edit: (title: string) => page.getByRole('button', { name: `Edit ${title}`, exact: true }),
        /**
         * Finds the delete button of a note.
         * @param title - Its title, as shown.
         * @returns The locator.
         */
        remove: (title: string) => page.getByRole('button', { name: `Delete ${title}`, exact: true }),
        pager: {
            pinned: page.locator('[data-test="pager-pinnedNotes"]'),
            all: page.locator('[data-test="pager-notes"]'),
        },
        turn: {
            pinned: {
                prev: page.locator('[data-test="subpage-prev-pinnedNotes"]'),
                next: page.locator('[data-test="subpage-next-pinnedNotes"]'),
            },
            all: {
                prev: page.locator('[data-test="subpage-prev-notes"]'),
                next: page.locator('[data-test="subpage-next-notes"]'),
            },
        },
        allNotesHeading: page.locator('[data-test="all-notes-zone"] h3'), // it counts the notes
    };
};

export default selectors;
