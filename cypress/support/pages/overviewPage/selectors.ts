const selectors = {
    accFilter: '[data-test^="dash-acc-"]',
    /**
     * Finds the button of a date range.
     * @param id - Its id.
     * @returns The selector.
     */
    range: (id: 'month' | '3m' | 'year' | 'all' | 'custom') => `[data-test="dash-range-${id}"]`,
    calendar: '[data-test^="calendar-"]',
    netWorth: '[data-test="dash-net-worth"]',
    cashFlow: '[data-test="dash-cash-flow"]',
    accounts: '[data-test="dash-accounts"]',
    categories: '[data-test="dash-categories"]',
    leftPane: '#pc-left, #pad-live',
    rightPane: '#pc-right, #pad-live',
    figure: 'p:last-child', // The amount under a heading such as "Net Worth"
    line: 'div.flex.justify-between', // One account or category with its amount
};

export default selectors;
