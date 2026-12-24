const selectors = {
    title: '[data-test=note-form] input[name=title]', // Note title
    body: '[data-test=note-form] textarea[name=body]', // Note text
    save: '[data-test=note-form] [data-test=save]', // "Add note" or "Save changes"
    editorHeading: '[data-test=note-editor] h2', // "New note" or "Edit note"
    search: '[data-test=search]', // "Search notes"
    note: '[data-test=note]', // One card for each note shown
    noteTitle: '[data-test=note] h2', // Its heading
    noteBody: 'p', // Its text, inside a card
    pin: './/button[.="Pin"]', // XPath, inside a card
    edit: './/button[.="Edit"]', // XPath, inside a card
    remove: '[data-test=delete]', // Inside a card
    empty: '[data-test=empty]', // "No notes to show."
};

export default selectors;
