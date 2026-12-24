const selectors = {
    name: '[data-test=account-form] input[name=name]', // Account name
    typeOption: '[data-test=account-form] select[name=type] option', // cash, bank, card, savings
    opening: '[data-test=account-form] input[name=opening]', // Opening balance
    save: '[data-test=account-form] [data-test=save]', // "Add account"
    account: '[data-test=account]', // Name and balance
    remove: '[data-test=delete]', // Inside a row
    error: '[data-test=error]', // Refusal from the server
};

export default selectors;
