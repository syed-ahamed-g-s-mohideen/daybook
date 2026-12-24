const selectors = {
    kindOption: '[data-test=kind] option', // expense, income, transfer
    amount: '[data-test=transaction-form] input[name=amount]', // Amount
    accountOption: '[data-test=transaction-form] select[name=accountId] option', // Filled once accounts load
    toAccountOption: '[data-test=transaction-form] select[name=toAccountId] option', // Transfers only
    categoryOption: '[data-test=transaction-form] select[name=category] option', // Category
    note: '[data-test=transaction-form] input[name=note]', // Note
    save: '[data-test=transaction-form] [data-test=save]', // "Add transaction"
    transaction: '[data-test=transaction]', // Note, date, accounts and signed amount
    remove: '[data-test=delete]', // Inside a row
};

export default selectors;
