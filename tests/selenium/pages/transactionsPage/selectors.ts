const selectors = {
    newTx: '[data-test="money-new-tx"]',
    ledgerCard: '[data-test="ledger-card"]',
    row: '[data-test="ledger-row"]',
    parts: {
        title: 'div:first-child > div > p', // Note, or the category when there is none
        category: 'div:first-child > div > span', // Icon and name of the category
        detail: 'div:first-child > div + p', // Date and accounts
        amount: 'div:last-child > span', // Amount with its sign
    },
    filterType: '[data-test="money-filter-type"]',
    filterCategory: '[data-test="money-filter-category"]',
    filterReset: '[data-test="money-filter-reset"]',
    menuType: '[data-test="money-menu-type"]',
    menuCategory: '[data-test="money-menu-category"]',
    /**
     * Finds a choice of the type filter.
     * @param kind - Value of the choice.
     * @returns The selector.
     */
    filterTypeOption: (kind: string) => `[data-test="money-opt-type-${kind}"]`,
    /**
     * Finds a choice of the category filter.
     * @param category - Value of the choice.
     * @returns The selector.
     */
    filterCategoryOption: (category: string) => `[data-test="money-opt-category-${category}"]`,
    /**
     * Finds the edit or delete button of a ledger entry.
     * @param action - "Edit" or "Delete".
     * @param title - Its title, as shown.
     * @returns The selector.
     */
    button: (action: 'Edit' | 'Delete', title: string) => `[aria-label="${action} ${title}"]`,
};

export default selectors;
