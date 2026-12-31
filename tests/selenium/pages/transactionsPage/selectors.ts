const selectors = {
    newTx: '[data-test="money-new-tx"]',
    ledgerCard: '[data-test="ledger-card"]',
    transaction: '[data-test="ledger-row"]',
    edit: '[data-test^="edit-tx-"]',
    remove: '[data-test^="del-tx-"]',
    filterType: '[data-test="money-filter-type"]',
    filterCategory: '[data-test="money-filter-category"]',
    filterReset: '[data-test="money-filter-reset"]',
    filterTypeOption: (kind: string) => `[data-test="money-opt-type-${kind}"]`,
    filterCategoryOption: (cat: string) => `[data-test="money-opt-category-${cat}"]`,
    modalBackdrop: '[data-test="modal-backdrop"]',
    modalForm: '[data-test="modal-form"]',
    modalSubmit: '[data-test="modal-submit"]',
    modalError: '[data-test="modal-error"]',
    amount: '[data-test="tx-amount"]',
    note: '[data-test="tx-note"]',
    customAccountName: '[data-test="custom-account-name"]',
    customToAccountName: '[data-test="custom-to-account-name"]',
};

export default selectors;
