const selectors = {
    openNoteModal: '[data-test="open-note-modal"]',
    search: '[data-test="note-search"]',
    pinnedZone: '[data-test="pinned-notes-zone"]',
    allZone: '[data-test="all-notes-zone"]',
    note: '[data-test="sticky-note"]',
    pinnedNoteTitle: '[data-test="pinned-notes-zone"] [data-test="sticky-note"] h4',
    unpinnedNoteTitle: '[data-test="all-notes-zone"] [data-test="sticky-note"] h4',
    noteBody: 'p.sticker-body',
    pin: '[data-test^="pin-note-"]',
    edit: '[data-test^="edit-note-"]',
    remove: '[data-test^="del-note-"]',
    modalBackdrop: '[data-test="modal-backdrop"]',
    modalForm: '[data-test="modal-form"]',
    modalSubmit: '[data-test="modal-submit"]',
    title: '[data-test="note-title"]',
    body: '[data-test="note-body"]',
    color: (idx: number) => `[data-test="note-color-${idx}"]`,
};

export default selectors;
