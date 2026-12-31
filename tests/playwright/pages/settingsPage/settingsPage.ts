import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import selectors from './selectors';

type BookTheme = 'forest' | 'espresso' | 'midnight';

/** Feature POM — Theme toggle, currency switcher, sample reset, clear workspace, and profile dropdown. */
export class SettingsPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/');

    cycleTheme = () => this.selectors.themeToggle.click();

    async resetToSample() {
        await this.selectors.resetData.click();
        await this.selectors.confirmYes.click();
    }

    async verifyTheme(theme: BookTheme) {
        await expect(this.selectors.stage).toHaveAttribute('data-theme', theme);
    }
}
