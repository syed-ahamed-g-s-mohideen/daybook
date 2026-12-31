const selectors = {
    grid: '[data-test="money-accounts-grid"]',
    tile: '[data-test="money-account-tile"]',
    name: '[data-test="account-form"] [name="name"]',
    type: '[data-test="account-form"] [name="type"]',
    opening: '[data-test="account-form"] [name="opening"]',
    save: '[data-test="account-form"] [data-test="save"]',
    cancel: '[data-test="account-form"] [data-test="cancel"]',
    row: '[data-test="account-row"]',
    card: '[data-test="accounts-card"]',
    total: '[data-test="accounts-total"]',
    balance: '[data-test="balance"]',
    action: (action: 'Edit' | 'Delete', name: string) => `[aria-label="${action} ${name}"]`,
    newTx: '[data-test="money-new-tx"]',
};

export default selectors;
