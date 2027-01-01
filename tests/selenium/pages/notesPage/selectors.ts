const selectors = {
    openNoteModal: '[data-test="open-note-modal"]',
    search: '[data-test="note-search"]',
    pinnedZone: '[data-test="pinned-notes-zone"]',
    allZone: '[data-test="all-notes-zone"]',
    titles: {
        pinned: '[data-test="pinned-notes-zone"] [data-test="sticky-note"] h4',
        all: '[data-test="all-notes-zone"] [data-test="sticky-note"] h4',
    },
    note: '[data-test="sticky-note"]',
    parts: { title: 'h4', body: '.sticker-body' },
    /**
     * Finds the button that pins or unpins a note.
     * @param title - Its title, as shown.
     * @returns The selector.
     */
    pin: (title: string) => `[aria-label="Pin ${title}"]`,
    /**
     * Finds the edit button of a note.
     * @param title - Its title, as shown.
     * @returns The selector.
     */
    edit: (title: string) => `[aria-label="Edit ${title}"]`,
    /**
     * Finds the delete button of a note.
     * @param title - Its title, as shown.
     * @returns The selector.
     */
    remove: (title: string) => `[aria-label="Delete ${title}"]`,
};

export default selectors;
