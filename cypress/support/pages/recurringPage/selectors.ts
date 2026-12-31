const selectors = {
    card: '[data-test="bills-card"]',
    row: '[data-test="bill-row"]',
    openFromToday: '[data-test="open-bill-modal"]',
    openFromDashboard: '[data-test="dash-new-bill"]',
    openFromMoney: '[data-test="money-new-bill"]',
    pay: (id: string) => `[data-test="pay-bill-${id}"]`,
    edit: (id: string) => `[data-test="edit-bill-${id}"]`,
    del: (id: string) => `[data-test="del-bill-${id}"]`,
    stampPaid: '[data-test="stamp-paid"]',
};

export default selectors;
