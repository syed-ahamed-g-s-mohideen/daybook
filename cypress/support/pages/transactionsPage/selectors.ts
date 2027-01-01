const selectors = {
    newTx: '[data-test="money-new-tx"]',
    newTxFromToday: '[data-test="open-tx-modal"]',
    newBill: '[data-test="money-new-bill"]',
    month: {
        prev: '[data-test="money-month-prev"]',
        next: '[data-test="money-month-next"]',
        current: '[data-test="money-month-current"]',
        all: '[data-test="money-month-all"]',
    },
    monthLabel: '[data-test="money-month-label"]',
    filterType: '[data-test="money-filter-type"]',
    filterCategory: '[data-test="money-filter-category"]',
    menuType: '[data-test="money-menu-type"]',
    menuCategory: '[data-test="money-menu-category"]',
    /**
     * Finds a choice of the type filter.
     * @param value - Value of the choice.
     * @returns The selector.
     */
    optType: (value: string) => `[data-test="money-opt-type-${value}"]`,
    /**
     * Finds a choice of the category filter.
     * @param value - Value of the choice.
     * @returns The selector.
     */
    optCategory: (value: string) => `[data-test="money-opt-category-${value}"]`,
    filterReset: '[data-test="money-filter-reset"]',
    summaryPane: '#pc-left, #pad-live',
    ledgerCard: '[data-test="ledger-card"]',
    ledgerRow: '[data-test="ledger-row"]',
    /**
     * Finds the edit button of a ledger entry.
     * @param title - Its title, as shown.
     * @returns The selector.
     */
    editEntry: (title: string) => `[data-test="ledger-row"] [aria-label="Edit ${title}"]`,
    /**
     * Finds the delete button of a ledger entry.
     * @param title - Its title, as shown.
     * @returns The selector.
     */
    deleteEntry: (title: string) => `[data-test="ledger-row"] [aria-label="Delete ${title}"]`,
    entryTitle: 'div:first-child > div > p', // Note, or the category when there is none
    entryCategory: 'div:first-child > div > span', // Icon and name of the category
    entryDetail: 'div:first-child > div + p', // Date and accounts
    entryAmount: 'div:last-child > span', // Amount with its sign
    pager: '[data-test="pager-money"]',
    prevPage: '[data-test="subpage-prev-money"]',
    nextPage: '[data-test="subpage-next-money"]',
};

export default selectors;
