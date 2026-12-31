const selectors = {
    closedFront: '[data-test="closed-cover-front"]',
    closedBack: '[data-test="closed-cover-back"]',
    openJournal: '[data-test="open-journal-btn"]',
    reopenJournal: '[data-test="reopen-journal-btn"]',
    closeFrontStrip: '[data-test="close-front-strip"]',
    closeBackStrip: '[data-test="close-back-strip"]',
    tab: (chapter: string) => `[data-test="pc-tab-${chapter}"]`,
    profileTrigger: '[data-test="profile-trigger"]',
    profileMenu: '[data-test="profile-menu"]',
    profileOption: '[data-test^="profile-option-"]',
    currency: (code: string) => `[data-test="currency-${code}"]`,
    newProfileBtn: '[data-test="new-profile-btn"]',
    clearWorkspaceBtn: '[data-test="clear-workspace-btn"]',
    themeToggle: '[data-test="theme-toggle"]',
    resetData: '[data-test="reset-data"]',
    modalForm: '[data-test="modal-form"]',
    modalSubmit: '[data-test="modal-submit"]',
    modalBackdrop: '[data-test="modal-backdrop"]',
    profileName: '[data-test="profile-name"]',
    profileIcon: (icon: string) => `[data-test="profile-icon-${icon}"]`,
};

export default selectors;
