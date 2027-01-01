import type { Page } from '@playwright/test';

/**
 * Builds the locators of the book and its menus.
 * @param page - The page to look in.
 * @returns The locators.
 */
const selectors = (page: Page) => ({
    stage: page.locator('#book-stage'), // root stage holding data-theme
    error: page.locator('[data-test="error"]'), // API error alert banner
    retryLoad: page.locator('[data-test="retry-load"]'), // retry button inside error banner
    themeToggle: page.locator('[data-test="theme-toggle"]'), // forest / espresso / midnight toggle
    resetData: page.locator('[data-test="reset-data"]'), // resets workspace to sample data
    profileTrigger: page.locator('[data-test="profile-trigger"]'), // opens journal profile & currency dropdown
    profileMenu: page.locator('[data-test="profile-menu"]'), // dropdown panel
    /**
     * Finds one journal in the menu by its id.
     * @param id - Its id.
     * @returns The locator.
     */
    profileOption: (id: string) => page.locator(`[data-test="profile-option-${id}"]`),
    /**
     * Finds one journal in the menu by its name.
     * @param name - Its name, as shown.
     * @returns The locator.
     */
    profileOptionByName: (name: string) =>
        page.locator('[data-test="profile-menu"] button[data-test^="profile-option-"]', { hasText: name }), // profile row by label
    /**
     * Finds the button of a currency.
     * @param code - Currency code.
     * @returns The locator.
     */
    currencyButton: (code: 'INR' | 'USD' | 'EUR' | 'GBP') => page.locator(`[data-test="currency-${code}"]`),
    newProfileBtn: page.locator('[data-test="new-profile-btn"]'), // opens New Journal Profile modal
    question: page.locator('[data-test="confirm-dialog"]'), // question in front of the page
    /**
     * Finds the button that answers the question of the page.
     * @param which - Which of the two.
     * @returns The locator.
     */
    answer: (which: 'yes' | 'no') => page.locator(`[data-test="confirm-${which}"]`),
    clearWorkspaceBtn: page.locator('[data-test="clear-workspace-btn"]'), // clears all workspace data
    // Closed covers & book chrome
    closedCoverFront: page.locator('[data-test="closed-cover-front"]'),
    closedCoverBack: page.locator('[data-test="closed-cover-back"]'),
    openJournalBtn: page.locator('[data-test="open-journal-btn"]'),
    reopenJournalBtn: page.locator('[data-test="reopen-journal-btn"]'),
    closedRibbon: page.locator('[data-test="closed-ribbon"]'),
    spineRibbon: page.locator('[data-test="spine-ribbon"]'),
    closeFrontStrip: page.locator('[data-test="close-front-strip"]'),
    closeBackStrip: page.locator('[data-test="close-back-strip"]'),
    peelPrev: page.locator('[data-test="peel-prev"]'),
    peelNext: page.locator('[data-test="peel-next"]'),
    // Open book of a computer
    spreadNumber: page.locator('#pc-shell [data-test="page-number"]'),
    leftPage: page.locator('#pc-left'),
    rightPage: page.locator('#pc-right'),
    blankPage: page.locator('#pc-right [data-test="blank-page"]'),
    ruledList: page.locator('#pc-shell .page-list.is-continued'), // list that goes on over the leaf
    /**
     * Finds the tabs of one side of the open book.
     * @param side - Which side.
     * @returns The locator.
     */
    sideTabs: (side: 'left' | 'right') => page.locator(`#pc-shell [data-tab-side="${side}"][data-test^="pc-tab-"]`),
    joinedTabs: page.locator('#pc-shell .side-bookmark.active, #pc-shell .side-bookmark.is-top-left'),
    // Chapter tabs (PC side tabs vs tablet/phone pad bottom tabs)
    /**
     * Finds the side tab of a chapter in the open book.
     * @param name - Its name, as shown.
     * @returns The locator.
     */
    pcTab: (name: string) => page.locator(`[data-test="pc-tab-${name.toLowerCase()}"]`),
    /**
     * Finds the tab of a chapter in the notebook.
     * @param name - Its name, as shown.
     * @returns The locator.
     */
    padTab: (name: string) => page.locator(`[data-test="pad-tab-${name.toLowerCase()}"]`),
    padOpenTab: page.locator('.pad-bottom-tabs [aria-current="page"]'), // tab of the chapter that is open
    padBottomTabs: page.locator('.pad-bottom-tabs [data-test^="pad-tab-"]'), // tabs at the foot of the notebook
    padPage: page.locator('#pad-live'), // page of the notebook that is open
    loadingList: page.locator('[data-test="part-loading"]'), // list that has not arrived yet
    padShell: page.locator('.pad-shell'), // paper of the notebook, with the edges of the pages under it
    padFlip: page.locator('[data-test="pad-flip-right"]'), // turns the spiral pad over
    padBackBanner: page.locator('[data-test="pad-back-banner"]'), // names the chapter on the back
    padBackNext: page.locator('[data-test="pad-back-next"]'), // next page of that chapter
    padBringFront: page.locator('[data-test="pad-bring-front"]'), // brings a page on the back to the front

    // Tabs of the parts of Today and of Money
    /**
     * Finds the tab of a part of a chapter.
     * @param name - Name on the tab.
     * @returns The locator.
     */
    sectionTab: (name: string) => page.locator(`[data-test="section-${name.toLowerCase()}"]`),

    // Pager of a list that goes on over more pages
    /**
     * Finds the pager of a long list.
     * @param key - Name of the list.
     * @returns The locator.
     */
    listPager: (key: string) => page.locator(`[data-test="pager-${key}"]`),
    /**
     * Finds the button that shows the part of a long list before this one.
     * @param key - Name of the list.
     * @returns The locator.
     */
    listPrev: (key: string) => page.locator(`[data-test="subpage-prev-${key}"]`),
    /**
     * Finds the button that shows the next part of a long list.
     * @param key - Name of the list.
     * @returns The locator.
     */
    listNext: (key: string) => page.locator(`[data-test="subpage-next-${key}"]`),
});

export default selectors;
