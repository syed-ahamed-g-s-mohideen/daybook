import type { Page } from '@playwright/test';

const selectors = (page: Page) => ({
    stage: page.locator('#book-stage'), // root stage holding data-theme
    error: page.locator('[data-test="error"]'), // API error alert banner
    retryLoad: page.locator('[data-test="retry-load"]'), // retry button inside error banner
    themeToggle: page.locator('[data-test="theme-toggle"]'), // forest / espresso / midnight toggle
    resetData: page.locator('[data-test="reset-data"]'), // resets workspace to sample data
    profileTrigger: page.locator('[data-test="profile-trigger"]'), // opens journal profile & currency dropdown
    profileMenu: page.locator('[data-test="profile-menu"]'), // dropdown panel
    profileOption: (id: string) => page.locator(`[data-test="profile-option-${id}"]`), // profile row
    profileOptionByName: (name: string) =>
        page.locator('[data-test="profile-menu"] button[data-test^="profile-option-"]', { hasText: name }), // profile row by label
    currencyButton: (code: 'INR' | 'USD' | 'EUR' | 'GBP') => page.locator(`[data-test="currency-${code}"]`), // currency picker button
    newProfileBtn: page.locator('[data-test="new-profile-btn"]'), // opens New Journal Profile modal
    confirmYes: page.locator('[data-test="confirm-yes"]'), // goes on with what the page asked about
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
    // Chapter tabs (PC side tabs vs tablet/phone pad bottom tabs)
    pcTab: (name: string) => page.locator(`[data-test="pc-tab-${name.toLowerCase()}"]`),
    padTab: (name: string) => page.locator(`[data-test="pad-tab-${name.toLowerCase()}"]`),
    padFlip: page.locator('[data-test="pad-flip-right"]'), // turns the spiral pad over
    padBringFront: page.locator('[data-test="pad-bring-front"]'), // brings a page on the back to the front

    // Pager of a list that goes on over more pages
    listPager: (key: string) => page.locator(`[data-test="pager-${key}"]`),
    listPrev: (key: string) => page.locator(`[data-test="subpage-prev-${key}"]`),
    listNext: (key: string) => page.locator(`[data-test="subpage-next-${key}"]`),
    // Shared BookModal elements
    modal: page.locator('[data-test="modal-backdrop"]'),
    modalHeading: page.locator('[data-test="modal-backdrop"] h2'),
    modalForm: page.locator('[data-test="modal-form"]'),
    modalError: page.locator('[data-test="modal-error"]'),
    modalClose: page.locator('[data-test="modal-close"]'),
    modalCancel: page.locator('[data-test="modal-cancel"]'),
    modalSubmit: page.locator('[data-test="modal-submit"]'),
    selectTrigger: (fieldKey: string) => page.locator(`[data-test="select-${fieldKey}"]`),
    selectMenu: (fieldKey: string) => page.locator(`[data-test="menu-${fieldKey}"]`),
    selectOption: (fieldKey: string, value: string) => page.locator(`[data-test="option-${fieldKey}-${value}"]`),
    selectOptionByLabel: (fieldKey: string, label: string) =>
        page.locator(`[data-test="menu-${fieldKey}"] button`, { hasText: label }),
    dateTrigger: (fieldKey: string) => page.locator(`[data-test="date-${fieldKey}"]`),
    calendar: (fieldKey: string) => page.locator(`[data-test="calendar-${fieldKey}"]`),
    calendarDay: (iso: string) => page.locator(`[data-test="cal-day-${iso}"]`),
    calPrev: page.locator('[data-test="cal-prev"]'),
    calNext: page.locator('[data-test="cal-next"]'),
    calToday: page.locator('[data-test="cal-today"]'),
    calClear: page.locator('[data-test="cal-clear"]'),
    calDone: page.locator('[data-test="cal-done"]'),
    timeTrigger: (fieldKey: string) => page.locator(`[data-test="time-${fieldKey}"]`),
    timePopover: (fieldKey: string) => page.locator(`[data-test="time-popover-${fieldKey}"]`),
    timePeriod: (period: 'AM' | 'PM') => page.locator(`[data-test="time-period-${period}"]`),
    timeHour: (hour12: number) => page.locator(`[data-test="time-hour-${hour12}"]`),
    timeMinute: (minute: number) => page.locator(`[data-test="time-min-${minute}"]`),
    timeClear: page.locator('[data-test="time-clear"]'),
    timeDone: page.locator('[data-test="time-done"]'),
    profileNameInput: page.locator('[data-test="profile-name"]'),
    profileIcon: (icon: string) => page.locator(`[data-test="profile-icon-${icon}"]`),
});

export default selectors;
