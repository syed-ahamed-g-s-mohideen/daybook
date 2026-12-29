const selectors = {
    title: '[data-test=title]', // Page heading
    error: '[data-test=error]', // What went wrong
    kind: '[data-test=kind]', // Expense, income or transfer
    amount: '[data-test=transaction-form] input[name=amount]', // Amount
    date: '[data-test=transaction-form] input[name=date]', // Date
    account: '[data-test=transaction-form] select[name=accountId]', // Account paid from or into
    toAccount: '[data-test=transaction-form] select[name=toAccountId]', // Shown for a transfer only
    category: '[data-test=transaction-form] select[name=category]', // Category
    note: '[data-test=transaction-form] input[name=note]', // Note
    save: '[data-test=transaction-form] [data-test=save]', // "Add transaction"
    month: '[data-test=month]', // Month of the list
    row: '[data-test=transaction]', // One transaction
    rowAmount: '[data-test=amount]', // Signed amount of a row
    empty: '[data-test=empty]', // Message of an empty month
    delete: (name: string) => `[aria-label="Delete ${name}"]`, // Delete button, by note or category
    edit: (name: string) => `[aria-label="Edit ${name}"]`, // Edit button, by note or category
    cancel: '[data-test=cancel]', // Cancels editing
    accountOption: '[data-test=transaction-form] select[name=accountId] option', // Loaded accounts
};

export default selectors;
