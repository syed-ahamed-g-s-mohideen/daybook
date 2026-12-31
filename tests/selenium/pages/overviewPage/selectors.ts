const selectors = {
    netWorth: '[data-test="dash-net-worth"]',
    cashFlow: '[data-test="dash-cash-flow"]',
    accounts: '[data-test="dash-accounts"]',
    categories: '[data-test="dash-categories"]',
    accountFilterAll: '[data-test="dash-acc-all"]',
    accountFilter: '[data-test^="dash-acc-"]',
    range: (id: string) => `[data-test="dash-range-${id}"]`,
};

export default selectors;
