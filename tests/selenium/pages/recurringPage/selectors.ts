const selectors = {
    billsCard: '[data-test="bills-card"]',
    openFrom: {
        today: '[data-test="open-bill-modal"]',
        dashboard: '[data-test="dash-new-bill"]',
        money: '[data-test="money-new-bill"]',
    },
    row: '[data-test="bill-row"]',
    parts: {
        detail: 'div:first-child > div + p', // Due line
        amount: 'div:last-child > span:first-child', // Amount of one payment
        stamp: '[data-test="stamp-paid"]', // PAID stamp
        pay: '[aria-label^="Mark Paid: "]', // Button that marks it paid
    },
    /**
     * Finds the button that marks a due payment as paid.
     * @param name - Its name, as shown.
     * @returns The selector.
     */
    pay: (name: string) => `[aria-label^="Mark Paid: ${name} of "]`,
    /**
     * Finds the delete button of a payment.
     * @param name - Its name, as shown.
     * @returns The selector.
     */
    remove: (name: string) => `[aria-label="Delete ${name}"]`,
};

export default selectors;
