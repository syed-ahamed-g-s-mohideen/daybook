const selectors = {
    card: '[data-test="bills-card"]',
    row: '[data-test="bill-row"]',
    openFromToday: '[data-test="open-bill-modal"]',
    openFromDashboard: '[data-test="dash-new-bill"]',
    openFromMoney: '[data-test="money-new-bill"]',
    pay: (id: string) => `[data-test="pay-bill-${id}"]`,
    edit: (id: string) => `[data-test="edit-bill-${id}"]`,
    del: (id: string) => `[data-test="del-bill-${id}"]`,
    listed: '[data-test="payment-row"]',
    cost: '[data-test="recurring-cost"]',
    group: (kind: 'expense' | 'income') => `[data-test="recurring-${kind}"]`,
    stop: '[data-test="stop"]',
    listAction: (action: 'Edit' | 'Delete', name: string) => `[aria-label="${action} ${name}"]`,
    stampPaid: '[data-test="stamp-paid"]',
};

export default selectors;
