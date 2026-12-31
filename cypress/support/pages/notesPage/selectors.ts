const selectors = {
    zone: {
        pinned: '[data-test="pinned-notes-zone"]',
        all: '[data-test="all-notes-zone"]',
    },
    openNoteModal: '[data-test="open-note-modal"]',
    search: '[data-test="note-search"]',
    stickyNote: '[data-test="sticky-note"]',
    title: 'h4',
    body: '.sticker-body',
    /**
     * Finds the button that pins or unpins a note.
     * @param title - Its title, as shown.
     * @returns The selector.
     */
    pinNote: (title: string) => `[aria-label="Pin ${title}"]`,
    /**
     * Finds the edit button of a note.
     * @param title - Its title, as shown.
     * @returns The selector.
     */
    editNote: (title: string) => `[aria-label="Edit ${title}"]`,
    /**
     * Finds the delete button of a note.
     * @param title - Its title, as shown.
     * @returns The selector.
     */
    delNote: (title: string) => `[aria-label="Delete ${title}"]`,
    readButton: '[data-test="sticky-note"] [aria-expanded]',
    noteText: '[data-test="sticky-note"] .sticker-body',
    pager: {
        pinned: '[data-test="pager-pinnedNotes"]',
        all: '[data-test="pager-notes"]',
    },
    turn: {
        pinned: {
            prev: '[data-test="subpage-prev-pinnedNotes"]',
            next: '[data-test="subpage-next-pinnedNotes"]',
        },
        all: {
            prev: '[data-test="subpage-prev-notes"]',
            next: '[data-test="subpage-next-notes"]',
        },
    },
};

export default selectors;
