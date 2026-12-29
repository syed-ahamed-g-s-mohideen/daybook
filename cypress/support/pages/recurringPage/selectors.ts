const selectors = {
    title: '[data-test=title]', // Page heading
    error: '[data-test=error]', // What went wrong
    name: '[data-test=recurring-form] input[name=name]', // Payment name
    kind: '[data-test=recurring-form] select[name=kind]', // Expense or income
    amount: '[data-test=recurring-form] input[name=amount]', // Amount
    account: '[data-test=recurring-form] select[name=accountId]', // Account
    category: '[data-test=recurring-form] select[name=category]', // Category
    every: '[data-test=recurring-form] select[name=every]', // Week, month or year
    start: '[data-test=recurring-form] input[name=start]', // First date
    end: '[data-test=recurring-form] input[name=end]', // Last date
    save: '[data-test=recurring-form] [data-test=save]', // "Add payment"
    row: '[data-test=payment]', // One recurring payment
    empty: '[data-test=empty]', // Message of an empty list
    delete: (name: string) => `[aria-label="Delete ${name}"]`, // Delete button, by payment name
    edit: (name: string) => `[aria-label="Edit ${name}"]`, // Edit button, by payment name
    cancel: '[data-test=cancel]', // Cancels editing
    accountOption: '[data-test=recurring-form] select[name=accountId] option', // Loaded accounts
    stop: 'button:contains("Stop")', // Inside a payment
};

export default selectors;
