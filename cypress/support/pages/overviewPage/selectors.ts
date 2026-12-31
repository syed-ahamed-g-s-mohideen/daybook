const selectors = {
    accAll: '[data-test="dash-acc-all"]',
    accFilter: (id: string) => `[data-test="dash-acc-${id}"]`,
    range: (id: 'month' | '3m' | 'year' | 'all' | 'custom') => `[data-test="dash-range-${id}"]`,
    netWorth: '[data-test="dash-net-worth"]',
    cashFlow: '[data-test="dash-cash-flow"]',
    accounts: '[data-test="dash-accounts"]',
    categories: '[data-test="dash-categories"]',
    leftPane: '#pc-left, #pad-live',
    rightPane: '#pc-right, #pad-live',
    newBill: '[data-test="dash-new-bill"]',
    dateBtn: (key: 'dashFrom' | 'dashTo') => `[data-test="date-${key}"]`,
    calendar: (key: 'dashFrom' | 'dashTo') => `[data-test="calendar-${key}"]`,
};

export default selectors;
