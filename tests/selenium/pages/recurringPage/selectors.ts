const selectors = {
    billsCard: '[data-test="bills-card"]',
    openFromToday: '[data-test="open-bill-modal"]',
    openFromMoney: '[data-test="money-new-bill"]',
    openFromDashboard: '[data-test="dash-new-bill"]',
    payment: '[data-test="bill-row"]',
    pay: '[data-test^="pay-bill-"]',
    stampPaid: '[data-test="stamp-paid"]',
    edit: '[data-test^="edit-bill-"]',
    remove: '[data-test^="del-bill-"]',
    modalBackdrop: '[data-test="modal-backdrop"]',
    modalForm: '[data-test="modal-form"]',
    modalSubmit: '[data-test="modal-submit"]',
    title: '[data-test="bill-title"]',
    amount: '[data-test="bill-amount"]',
};

export default selectors;
