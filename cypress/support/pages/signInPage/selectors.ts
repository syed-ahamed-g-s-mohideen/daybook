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
