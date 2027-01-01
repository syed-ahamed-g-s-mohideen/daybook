const selectors = {
    card: '[data-test="bills-card"]',
    row: '[data-test="bill-row"]',
    openFrom: {
        today: '[data-test="open-bill-modal"]',
        dashboard: '[data-test="dash-new-bill"]',
        money: '[data-test="money-new-bill"]',
    },
    /**
     * Finds the button that marks a due payment as paid.
     * @param name - Its name, as shown.
     * @returns The selector.
     */
    pay: (name: string) => `[aria-label^="Mark Paid: ${name} of "]`,
    /**
     * Finds the row of a bill by the name of its payment.
     * @param name - Its name, as shown.
     * @returns The selector.
     */
    billRow: (name: string) => `[data-test="bill-row"]:has([aria-label="Edit ${name}"])`,
    billDetail: 'div:first-child > div + p', // due line of a bill
    billAmount: 'div:last-child > span:first-child', // amount of one payment
    /**
     * Finds the edit or delete button of a payment.
     * @param action - "Edit" or "Delete".
     * @param name - Its name, as shown.
     * @returns The selector.
     */
    action: (action: 'Edit' | 'Delete', name: string) => `[aria-label="${action} ${name}"]`,
    listed: '[data-test="payment-row"]',
    cost: '[data-test="recurring-cost"]',
    /**
     * Finds the list of recurring expenses, or of income.
     * @param kind - Value of the choice.
     * @returns The selector.
     */
    group: (kind: 'expense' | 'income') => `[data-test="recurring-${kind}"]`,
    stop: '[data-test="stop"]',
    stampPaid: '[data-test="stamp-paid"]',
};

export default selectors;
