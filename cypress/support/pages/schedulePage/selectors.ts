const selectors = {
    title: '[data-test=title]', // Page heading
    error: '[data-test=error]', // What went wrong
    eventTitle: '[data-test=event-form] input[name=title]', // Title of a new event
    date: '[data-test=event-form] input[name=start]', // First date
    time: '[data-test=event-form] input[name=time]', // Time, empty for all day
    repeat: '[data-test=event-form] select[name=repeat]', // How often it comes round
    until: '[data-test=event-form] input[name=end]', // "Repeat until"
    save: '[data-test=event-form] [data-test=save]', // "Add event"
    from: '[data-test=from]', // Start of the list
    entry: '[data-test=entry]', // One date of an event
    empty: '[data-test=empty]', // Message of an empty list
    delete: (name: string) => `[aria-label="Delete ${name}"]`, // Delete button, by what it says it removes
    edit: (name: string) => `[aria-label="Edit ${name}"]`, // Edit button, by what it says it removes
    cancel: '[data-test=cancel]', // Cancels editing
    pagination: '[data-test=pagination]', // Page controls for long schedules
    prevPage: '[data-test=prev-page]', // Previous page button
    nextPage: '[data-test=next-page]', // Next page button
    pageInfo: '[data-test=page-info]', // Current page readout
};

export default selectors;
