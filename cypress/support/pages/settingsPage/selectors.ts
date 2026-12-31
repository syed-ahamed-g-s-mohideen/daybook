const selectors = {
    themeToggle: '[data-test="theme-toggle"]',
    profileTrigger: '[data-test="profile-trigger"]',
    profileMenu: '[data-test="profile-menu"]',
    profileOption: (id: string) => `[data-test="profile-option-${id}"]`,
    currencyBtn: (code: string) => `[data-test="currency-${code}"]`,
    currencyGroup: '[aria-describedby="currency-note"]',
    currencyNote: '#currency-note',
    newProfileBtn: '[data-test="new-profile-btn"]',
    clearWorkspaceBtn: '[data-test="clear-workspace-btn"]',
};

export default selectors;
