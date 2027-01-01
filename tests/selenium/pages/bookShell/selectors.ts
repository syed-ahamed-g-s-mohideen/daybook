const selectors = {
    closedFront: '[data-test="closed-cover-front"]',
    coverBoard: '.closed-cover-board',
    openCover: { front: '[data-test="open-journal-btn"]' },
    /**
     * Finds the side tab of a chapter.
     * @param chapter - Name of the chapter.
     * @returns The selector.
     */
    tab: (chapter: string) => `[data-test="pc-tab-${chapter}"]`,
    profileTrigger: '[data-test="profile-trigger"]',
    profileMenu: '[data-test="profile-menu"]',
    profileOption: '[data-test^="profile-option-"]',
    /**
     * Finds the button of a currency.
     * @param code - Currency code.
     * @returns The selector.
     */
    currency: (code: string) => `[data-test="currency-${code}"]`,
    newProfileBtn: '[data-test="new-profile-btn"]',
    tasksCard: '[data-test="tasks-card"]',
};

export default selectors;
