const selectors = {
    name: '[data-test=account-form] input[name=name]', // Account name
    opening: '[data-test=account-form] input[name=opening]', // Opening balance
    save: '[data-test=account-form] [data-test=save]', // "Add account"
    balance: '[data-test=balance]', // What each account holds
};

export default selectors;
