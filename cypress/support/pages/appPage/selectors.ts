const selectors = {
    stage: '#book-stage',
    deviceFrame: '#device-frame',
    pcLeft: '#pc-left',
    pcRight: '#pc-right',
    padLive: '#pad-live',
    /**
     * Finds the side tab of a chapter in the open book.
     * @param name - Its name, as shown.
     * @returns The selector.
     */
    pcTab: (name: string) => `[data-test="pc-tab-${name}"]`,
    /**
     * Finds the tab of a chapter in the notebook.
     * @param name - Its name, as shown.
     * @returns The selector.
     */
    padTab: (name: string) => `[data-test="pad-tab-${name}"]`,
    /**
     * Finds the tab of a chapter, of either kind, when it is current.
     * @param name - Its name, as shown.
     * @returns The selector.
     */
    currentTab: (name: string) => `[data-test$="-tab-${name}"][aria-current="page"]`,
    currentPcTab: 'nav.diary-tabs-col [aria-current="page"]',
    currentPadTab: 'nav.pad-bottom-tabs [aria-current="page"], .pad-top-tabs [aria-current="page"]',
    /**
     * Finds a control by its data-test name.
     * @param test - Its data-test name.
     * @returns The selector.
     */
    control: (test: string) => `[data-test="${test}"]`,
    resetData: '[data-test="reset-data"]',
    error: '[data-test="error"]',
    status: '[data-test="status"]',
    /**
     * Finds a list that is loading, or one that could not be loaded.
     * @param state - State of the list.
     * @returns The selector.
     */
    part: (state: 'loading' | 'failed') => `[data-test="part-${state}"]`,
    retryPart: '[data-test="part-failed"] button',
    question: '[data-test="confirm-dialog"]',
    /**
     * Finds the button that answers the question of the page.
     * @param which - Which of the two.
     * @returns The selector.
     */
    answer: (which: 'yes' | 'no') => (which === 'yes' ? '[data-test="confirm-yes"]' : '[data-test="confirm-no"]'),
    retryLoad: '[data-test="retry-load"]',
    /**
     * Finds one cover of the closed book.
     * @param which - Which of the two.
     * @returns The selector.
     */
    cover: (which: 'front' | 'back') => `[data-test="closed-cover-${which}"]`,
    coverBoard: '.closed-cover-board',
    /**
     * Finds the button of a cover that opens the book.
     * @param which - Which of the two.
     * @returns The selector.
     */
    coverAction: (which: 'front' | 'back') =>
        which === 'front' ? '[data-test="open-journal-btn"]' : '[data-test="reopen-journal-btn"]',
    padCoverAction: '[data-test="pad-cover-action"]',
    closedRibbon: '[data-test="closed-ribbon"]',
    spineRibbon: '[data-test="spine-ribbon"]',
    /**
     * Finds the strip that closes the book from one side.
     * @param which - Which of the two.
     * @returns The selector.
     */
    closeStrip: (which: 'front' | 'back') => `[data-test="close-${which}-strip"]`,
    /**
     * Finds the corner that turns the page back or on.
     * @param dir - Which way.
     * @returns The selector.
     */
    peel: (dir: 'prev' | 'next') => `[data-test="peel-${dir}"]`,
    rolledPage: '[data-test="rolled-page"]',
    /**
     * Finds an arrow of the pager of a list.
     * @param list - Name of the list.
     * @param dir - Which arrow.
     * @returns The selector.
     */
    pagerArrow: (list: string, dir: 'prev' | 'next') => `[data-test="subpage-${dir}-${list}"]`,
    /**
     * Finds the tab of a part of a chapter.
     * @param name - Name on the tab, in small letters.
     * @returns The selector.
     */
    sectionTab: (name: string) => `[data-test="section-${name}"]`,
    pcShell: '#pc-shell',
    spreadNumber: '#pc-shell [data-test="page-number"]',
    blankPage: '#pc-right [data-test="blank-page"]',
    ruledList: '.page-list.is-continued', // list that goes on over the leaf
    /**
     * Finds the tabs of one side of the open book.
     * @param side - Which side.
     * @returns The selector.
     */
    sideTabs: (side: 'left' | 'right') => `[data-tab-side="${side}"][data-test^="pc-tab-"]`,
    joinedTabs: '.side-bookmark.active, .side-bookmark.is-top-left',
    /**
     * Finds the edge of the notebook that turns a page.
     * @param side - Which edge.
     * @returns The selector.
     */
    padFlip: (side: 'left' | 'right') => `[data-test="pad-flip-${side}"]`,
    padBackBanner: '[data-test="pad-back-banner"]',
    padBringFront: '[data-test="pad-bring-front"]',
    padTopTab: '.pad-top-tabs [data-test^="pad-tab-"]', // tab of a section whose first page is turned
    padBottomTabs: '.pad-bottom-tabs [data-test^="pad-tab-"]', // tabs at the foot of the notebook
    padShell: '.pad-shell', // paper of the notebook, with the edges of the pages under it
};

export default selectors;
