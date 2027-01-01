import { expect } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';

export type BookTheme = 'forest' | 'espresso' | 'midnight' | 'oxblood';

/**
 * Theme, currency and journal controls that the header holds.
 */
export class SettingsPage extends BookShell {
    /**
     * Checks that the chosen theme is active on the page and on the button.
     * @param theme - Expected theme.
     * @param label - Its name on the button.
     * @example await settings.checkTheme('espresso', 'Espresso');
     */
    async checkTheme(theme: BookTheme, label: string) {
        await expect(this.selectors.stage).toHaveAttribute('data-theme', theme);
        await expect(this.selectors.themeToggle).toContainText(label);
    }
}
