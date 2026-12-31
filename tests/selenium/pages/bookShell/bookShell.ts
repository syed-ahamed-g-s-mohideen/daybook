import type { WebDriver } from 'selenium-webdriver';
import { click, clickWithText, fill, verifyShows, visible, waitGone } from '../../utils/element';
import selectors from './selectors';

export type ChapterName = 'today' | 'dashboard' | 'schedule' | 'notes' | 'money';

/** Shared open-book shell: cover open/close, chapter tabs, profiles, currency and theme. */
export class BookShell {
    constructor(private readonly driver: WebDriver) {}

    /** Clicks "Open Journal" on the closed front cover and waits for Today to render. */
    async openFromCover() {
        await visible(this.driver, selectors.closedFront);
        await click(this.driver, selectors.openJournal);
        await waitGone(this.driver, selectors.coverBoard); // it lies over the page until it has swung open
        await visible(this.driver, '[data-test="tasks-card"]');
    }

    /**
     * Turns directly to one of the 5 chapter tabs on the open PC book spread.
     * @param chapter - Chapter slug ("today", "dashboard", "schedule", "notes", "money").
     * @param readySelector - Element selector confirming the destination chapter spread is mounted.
     */
    async turnTo(chapter: ChapterName, readySelector: string) {
        await click(this.driver, selectors.tab(chapter));
        await visible(this.driver, readySelector);
    }

    /**
     * Creates a new isolated journal profile using the profile dropdown and modal.
     * @param name - Display name for the new profile.
     * @param icon - Optional emoji icon from the picker.
     */
    async createProfile(name: string, icon?: string) {
        await click(this.driver, selectors.profileTrigger);
        await visible(this.driver, selectors.profileMenu);
        await click(this.driver, selectors.newProfileBtn);
        await visible(this.driver, selectors.modalForm);
        if (icon) await click(this.driver, selectors.profileIcon(icon));
        await fill(this.driver, selectors.profileName, name);
        await click(this.driver, selectors.modalSubmit);
        await waitGone(this.driver, selectors.modalBackdrop);
        await this.verifyActiveProfile(name);
    }

    /**
     * Switches to an existing journal profile by visible name.
     * @param name - Profile name shown in the dropdown.
     */
    async switchProfile(name: string) {
        await click(this.driver, selectors.profileTrigger);
        await visible(this.driver, selectors.profileMenu);
        await clickWithText(this.driver, selectors.profileOption, name);
        await this.verifyActiveProfile(name);
    }

    /**
     * Changes the active workspace currency from the profile dropdown.
     * @param code - Currency code (INR, USD, EUR, GBP).
     */
    async selectCurrency(code: 'INR' | 'USD' | 'EUR' | 'GBP') {
        await click(this.driver, selectors.profileTrigger);
        await visible(this.driver, selectors.profileMenu);
        await click(this.driver, selectors.currency(code));
        await waitGone(this.driver, selectors.profileMenu);
    }

    /** Closes the open book back to the front cover. */
    async closeToFrontCover() {
        await click(this.driver, selectors.closeFrontStrip);
        await visible(this.driver, selectors.closedFront);
    }

    async verifyClosedFront() {
        await visible(this.driver, selectors.closedFront);
    }

    /** @param name - Expected profile name shown in the header trigger. */
    async verifyActiveProfile(name: string) {
        await verifyShows(
            this.driver,
            async () => (await visible(this.driver, selectors.profileTrigger)).getText().then((t) => t.includes(name)),
            true,
        );
    }
}
