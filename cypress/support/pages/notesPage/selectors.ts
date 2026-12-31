const selectors = {
    pinnedZone: '[data-test="pinned-notes-zone"]',
    allZone: '[data-test="all-notes-zone"]',
    openNoteModal: '[data-test="open-note-modal"]',
    search: '[data-test="note-search"]',
    stickyNote: '[data-test="sticky-note"]',
    pinNote: (id: string) => `[data-test="pin-note-${id}"]`,
    editNote: (id: string) => `[data-test="edit-note-${id}"]`,
    delNote: (id: string) => `[data-test="del-note-${id}"]`,
    readButton: '[data-test="sticky-note"] [aria-expanded]',
    noteText: '[data-test="sticky-note"] .sticker-body',
    noteCard: (id: string) => `[data-test="sticky-note"][data-note-id="${id}"]`,
    pagerPinned: '[data-test="pager-pinnedNotes"]',
    prevPinned: '[data-test="subpage-prev-pinnedNotes"]',
    nextPinned: '[data-test="subpage-next-pinnedNotes"]',
    pagerNotes: '[data-test="pager-notes"]',
    prevNotes: '[data-test="subpage-prev-notes"]',
    nextNotes: '[data-test="subpage-next-notes"]',
};

export default selectors;
