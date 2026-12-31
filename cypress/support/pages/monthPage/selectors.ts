const selectors = {
    month: '[data-test="month"]',
    /**
     * Finds the button that moves to the month before or after.
     * @param dir - Which way.
     * @returns The selector.
     */
    step: (dir: 'Previous' | 'Next') => `[aria-label="${dir} month"]`,
    /**
     * Finds one total of the month.
     * @param name - Its name, as shown.
     * @returns The selector.
     */
    total: (name: string) => `[data-test="month-${name}"]`,
    due: '[data-test="due-card"]',
    dueRow: '[data-test="due-row"]',
    year: '[data-test="year-card"]',
    yearRow: '[data-test="year-row"]',
};

export default selectors;
