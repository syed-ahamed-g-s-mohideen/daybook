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
    /**
     * Finds the tab of a chapter in the notebook.
     * @param chapter - Name of the chapter.
     * @returns The selector.
     */
    padTab: (chapter: string) => `[data-test="pad-tab-${chapter}"]`,
    padTopTab: '.pad-top-tabs [data-test^="pad-tab-"]', // tab of a section whose first page is turned
    padBottomTabs: '.pad-bottom-tabs [data-test^="pad-tab-"]', // tabs at the foot of the notebook
    padPage: '#pad-live',
    /**
     * Finds the corner that turns the page back or on.
     * @param dir - Which way.
     * @returns The selector.
     */
    peel: (dir: 'prev' | 'next') => `[data-test="peel-${dir}"]`,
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
