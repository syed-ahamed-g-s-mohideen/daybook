const selectors = {
    title: '[data-test=title]', // Page heading
    error: '[data-test=error]', // What went wrong
    noteTitle: '[data-test=note-form] input[name=title]', // Note title
    body: '[data-test=note-form] textarea[name=body]', // Note text
    save: '[data-test=note-form] [data-test=save]', // "Add note" or "Save changes"
    search: '[data-test=search]', // "Search notes"
    note: '[data-test=note]', // One saved note
    empty: '[data-test=empty]', // Message when no note matches
    delete: (name: string) => `[aria-label="Delete ${name}"]`, // Delete button, by note title
    editorHeading: '[data-test=note-editor] h2', // "New note" or "Edit note"
    noteHeading: 'h2', // Title of a saved note
    noteBody: 'p', // Text of a saved note
    button: 'button', // "Pin", "Unpin" and "Edit" inside a note
    cancel: '[data-test=cancel]', // Leaves the editor without saving
};

export default selectors;
