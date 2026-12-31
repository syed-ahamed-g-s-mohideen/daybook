const selectors = {
    stage: '#book-stage',
    question: '[data-test="confirm-dialog"]',
    /**
     * Finds the button that answers the question of the page.
     * @param which - Which of the two.
     * @returns The selector.
     */
    answer: (which: 'yes' | 'no') => `[data-test="confirm-${which}"]`,
    themeToggle: '[data-test="theme-toggle"]',
    profileTrigger: '[data-test="profile-trigger"]',
    profileMenu: '[data-test="profile-menu"]',
    /**
     * Finds one journal in the menu by its id.
     * @param id - Its id.
     * @returns The selector.
     */
    profileOption: (id: string) => `[data-test="profile-option-${id}"]`,
    anyProfileOption: '[data-test^="profile-option-"]',
    /**
     * Finds the button of a currency.
     * @param code - Currency code.
     * @returns The selector.
     */
    currencyBtn: (code: string) => `[data-test="currency-${code}"]`,
    currencyGroup: '[aria-describedby="currency-note"]',
    currencyNote: '#currency-note',
    newProfileBtn: '[data-test="new-profile-btn"]',
    clearWorkspaceBtn: '[data-test="clear-workspace-btn"]',
};

export default selectors;
