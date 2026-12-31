const selectors = {
    netWorth: '[data-test="dash-net-worth"]',
    netWorthFigure: '[data-test="dash-net-worth"] p:last-child',
    cashFlowFigure: '[data-test="dash-cash-flow"] p:last-child',
    accountLines: '[data-test="dash-accounts"] div.flex.justify-between', // One account with its balance
    categoryLines: '[data-test="dash-categories"] div.flex.justify-between', // One category with its amount
};

export default selectors;
