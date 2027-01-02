const selectors = {
    signInForm: '[data-test="signin-form"]',
    useDemo: '[data-test="use-demo"]',
    username: '[data-test="signin-username"]',
    password: '[data-test="signin-password"]',
    signIn: '[data-test="signin-submit"]',
    signInMessage: '[data-test="signin-message"]',
    problem: '[data-test="signin-problem"]',
    newTab: '[data-test="signin-tab-up"]',
    newUsername: '[data-test="signup-username"]',
    newEmail: '[data-test="signup-email"]',
    newPassword: '[data-test="signup-password"]',
    confirm: '[data-test="signup-confirm"]',
    signUp: '[data-test="signup-submit"]',
    signUpMessage: '[data-test="signup-message"]',
    forgotten: '[data-test="forgot-password"]',
    resetUsername: '[data-test="reset-username"]',
    resetCode: '[data-test="reset-code"]',
    resetPassword: '[data-test="reset-password"]',
    resetConfirm: '[data-test="reset-confirm"]',
    reset: '[data-test="reset-submit"]',
    resetMessage: '[data-test="reset-message"]',
    resetBack: '[data-test="reset-back"]',
    recoveryCode: '[data-test="recovery-code"]',
    copyCode: '[data-test="copy-code"]',
    copyStatus: '[data-test="copy-status"]',
    recoveryMessage: '[data-test="recovery-message"]',
    recoveryKept: '[data-test="recovery-kept"]',
    /**
     * Finds the line of one password rule.
     * @param id - Which rule.
     * @returns The selector.
     */
    rule: (id: string) => `[data-test="rule-${id}"]`,
    profileTrigger: '[data-test="profile-trigger"]',
    signOut: '[data-test="sign-out-btn"]',
    coverSignOut: '[data-test="cover-sign-out"]',
    theme: '[data-test="signin-theme"]',
    /**
     * Finds the swatch of one colour.
     * @param id - Which colour.
     * @returns The selector.
     */
    themeOption: (id: string) => `[data-test="theme-option-${id}"]`,
    profileMenu: '[data-test="profile-menu"]',
};

export default selectors;
