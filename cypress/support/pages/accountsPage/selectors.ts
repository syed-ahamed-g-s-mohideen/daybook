const selectors = {
    title: '[data-test=title]', // Page heading
    error: '[data-test=error]', // What went wrong
    name: '[data-test=account-form] input[name=name]', // Account name
    type: '[data-test=account-form] select[name=type]', // Cash, bank, card or savings
    opening: '[data-test=account-form] input[name=opening]', // Opening balance
    save: '[data-test=account-form] [data-test=save]', // "Add account"
    row: '[data-test=account]', // One account
    balance: '[data-test=balance]', // What the account holds
    empty: '[data-test=empty]', // Message of an empty list
    delete: (name: string) => `[aria-label="Delete ${name}"]`, // Delete button, by account name
    edit: (name: string) => `[aria-label="Edit ${name}"]`, // Edit button, by account name
    cancel: '[data-test=cancel]', // Cancels editing
    icon: (type: string) => `[aria-label=${type}]`, // Icon of an account, by type
};

export default selectors;
