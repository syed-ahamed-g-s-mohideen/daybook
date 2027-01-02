import type { Page } from '@playwright/test';

/**
 * Builds the locators of the sign-in book.
 * @param page - The page to look in.
 * @returns The locators.
 */
const selectors = (page: Page) => ({
    useDemo: page.locator('[data-test="use-demo"]'),
    username: page.locator('[data-test="signin-username"]'),
    password: page.locator('[data-test="signin-password"]'),
    signIn: page.locator('[data-test="signin-submit"]'),
    signInMessage: page.locator('[data-test="signin-message"]'),
    newUsername: page.locator('[data-test="signup-username"]'),
    newEmail: page.locator('[data-test="signup-email"]'),
    newPassword: page.locator('[data-test="signup-password"]'),
    confirm: page.locator('[data-test="signup-confirm"]'),
    signUp: page.locator('[data-test="signup-submit"]'),
    signUpMessage: page.locator('[data-test="signup-message"]'),
    forgotten: page.locator('[data-test="forgot-password"]'),
    resetUsername: page.locator('[data-test="reset-username"]'),
    resetCode: page.locator('[data-test="reset-code"]'),
    resetPassword: page.locator('[data-test="reset-password"]'),
    resetConfirm: page.locator('[data-test="reset-confirm"]'),
    reset: page.locator('[data-test="reset-submit"]'),
    resetMessage: page.locator('[data-test="reset-message"]'),
    resetBack: page.locator('[data-test="reset-back"]'),
    recoveryCode: page.locator('[data-test="recovery-code"]'),
    copyCode: page.locator('[data-test="copy-code"]'),
    copyStatus: page.locator('[data-test="copy-status"]'),
    recoveryMessage: page.locator('[data-test="recovery-message"]'),
    recoveryKept: page.locator('[data-test="recovery-kept"]'),
    /**
     * Finds the line of one password rule.
     * @param id - Which rule.
     * @returns The locator.
     */
    rule: (id: string) => page.locator(`[data-test="rule-${id}"]`),
    profileTrigger: page.locator('[data-test="profile-trigger"]'),
    coverSignOut: page.locator('[data-test="cover-sign-out"]'), // sign out on the shut book
    newTab: page.locator('[data-test="signin-tab-up"]'), // tab to the sign-up page on a narrow screen
    signOut: page.locator('[data-test="sign-out-btn"]'),
    frontCover: page.locator('[data-test="closed-cover-front"]'),
});

export default selectors;
