const selectors = {
    month: '[data-test="month"]',
    step: (dir: 'Previous' | 'Next') => `[aria-label="${dir} month"]`,
    total: (name: string) => `[data-test="month-${name}"]`,
    due: '[data-test="due-card"]',
    dueRow: '[data-test="due-row"]',
    paid: '.stamp-paid',
    year: '[data-test="year-card"]',
    yearRow: '[data-test="year-row"]',
};

export default selectors;
