const selectors = {
    name: '[data-test=recurring-form] input[name=name]', // Payment name
    amount: '[data-test=recurring-form] input[name=amount]', // Amount
    accountOption: '[data-test=recurring-form] select[name=accountId] option', // Filled once accounts load
    categoryOption: '[data-test=recurring-form] select[name=category] option', // Category
    save: '[data-test=recurring-form] [data-test=save]', // "Add payment"
    payment: '[data-test=payment]', // Name, schedule and amount
    stop: './/button[.="Stop"]', // XPath, inside a row
    remove: '[data-test=delete]', // Inside a row
    empty: '[data-test=recurring] [data-test=empty]', // "No recurring payments yet."
};

export default selectors;
