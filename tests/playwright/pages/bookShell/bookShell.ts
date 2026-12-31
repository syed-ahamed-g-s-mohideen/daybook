import { expect, type Locator, type Page } from '@playwright/test';
import selectors from './selectors';

const MONTHS_LONG = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
];

/** Shared Open-Book / Spiral-Pad shell controls and custom modal widgets. */
export class BookShell {
    readonly selectors: ReturnType<typeof selectors>;

    constructor(protected readonly page: Page) {
        this.selectors = selectors(page);
    }

    /**
     * Returns the active chapter tab locator for the current viewport (PC side tabs vs spiral pad bottom tabs).
     * @param name - Chapter label (Today, Dashboard, Schedule, Notes, Money).
     * @returns Locator for the chapter tab button.
     */
    chapterTab(name: string): Locator {
        const width = this.page.viewportSize()?.width ?? 1280;
        return width >= 1024 ? this.selectors.pcTab(name) : this.selectors.padTab(name);
    }

    /**
     * Opens a chapter by its tab. The spiral pad keeps the tabs of turned chapters on its back, so there the pad is
     * turned over first and the page is brought to the front.
     * @param name - Chapter label.
     */
    async goTo(name: string) {
        const tab = this.chapterTab(name);

        if (!(await tab.isVisible())) await this.selectors.padFlip.click();
        await tab.click();
        if (await this.selectors.padBringFront.isVisible()) await this.selectors.padBringFront.click();
        await this.verifyCurrentChapter(name);
    }

    /**
     * Reads a list that can go on over more pages, and turns back to its first page.
     * @param rows - Rows to read on each page.
     * @param key - List that the pager belongs to.
     * @returns The text of every row, in order.
     */
    async readPages(rows: Locator, key: 'money' | 'schedule') {
        const position = this.selectors.listPager(key);
        const turn = async (button: Locator) => {
            const before = await position.innerText();
            await button.click();
            await expect(position).not.toHaveText(before);
        };
        const canTurn = async (button: Locator) => (await button.isVisible()) && (await button.isEnabled());
        const texts = await rows.allInnerTexts();

        while (await canTurn(this.selectors.listNext(key))) {
            await turn(this.selectors.listNext(key));
            texts.push(...(await rows.allInnerTexts()));
        }
        while (await canTurn(this.selectors.listPrev(key))) await turn(this.selectors.listPrev(key));
        return texts;
    }

    async verifyCurrentChapter(name: string) {
        await expect(this.chapterTab(name)).toHaveAttribute('aria-current', 'page');
    }

    /**
     * Opens the journal profile & currency dropdown menu if it is not already visible.
     */
    async openProfileMenu() {
        if (!(await this.selectors.profileMenu.isVisible())) {
            await this.selectors.profileTrigger.click();
        }
        await expect(this.selectors.profileMenu).toBeVisible();
    }

    async chooseCurrency(code: 'INR' | 'USD' | 'EUR' | 'GBP') {
        await this.openProfileMenu();
        await this.selectors.currencyButton(code).click();
    }

    /** Empties the journal from the profile menu, and says yes when the page asks. */
    async clearWorkspace() {
        await this.openProfileMenu();
        await this.selectors.clearWorkspaceBtn.click();
        await this.selectors.confirmYes.click();
    }

    async switchProfile(name: string) {
        await this.openProfileMenu();
        await this.selectors.profileOptionByName(name).click();
    }

    /**
     * Creates a new journal profile from the profile dropdown modal.
     * @param name - Display name for the new profile.
     * @param icon - Optional emoji icon.
     */
    async createProfile(name: string, icon?: string) {
        await this.openProfileMenu();
        await this.selectors.newProfileBtn.click();
        if (icon) await this.selectors.profileIcon(icon).click();
        await this.selectors.profileNameInput.fill(name);
        await this.selectors.modalSubmit.click();
    }

    /**
     * Opens a custom book select dropdown and picks an option by value.
     * @param fieldKey - Modal field key (kind, category, priority, every, repeat, etc.).
     * @param value - Option value string.
     */
    async pickSelect(fieldKey: string, value: string) {
        await this.selectors.selectTrigger(fieldKey).click();
        await this.selectors.selectOption(fieldKey, value).click();
    }

    /**
     * Opens a custom book select dropdown and picks an option by visible label.
     * @param fieldKey - Modal field key (account, toAccount, billAccount, etc.).
     * @param label - Visible option label text.
     */
    async pickSelectByLabel(fieldKey: string, label: string) {
        await this.selectors.selectTrigger(fieldKey).click();
        await this.selectors.selectOptionByLabel(fieldKey, label).click();
    }

    /**
     * Picks an ISO YYYY-MM-DD date in a custom book calendar popover, or clears it when empty.
     * @param fieldKey - Modal/filter date field key (date, due, taskDue, evDate, dashFrom, dashTo).
     * @param iso - Target ISO date string or empty string to clear.
     */
    async pickDate(fieldKey: string, iso: string) {
        await this.selectors.dateTrigger(fieldKey).click();
        if (!iso) {
            await this.selectors.calClear.click();
            return;
        }
        const [targetYear, targetMonth] = iso.split('-').map(Number);
        const targetIndex = targetYear * 12 + (targetMonth - 1);
        const cal = this.selectors.calendar(fieldKey);

        for (let step = 0; step < 36; step += 1) {
            const heading = (await cal.locator('span.font-serif').textContent())?.trim() ?? '';
            const match = /^([A-Za-z]+)\s+(\d{4})$/.exec(heading);
            if (!match) break;
            const curMonth = MONTHS_LONG.indexOf(match[1]);
            const curIndex = Number(match[2]) * 12 + curMonth;
            if (curIndex === targetIndex) break;
            if (curIndex < targetIndex) await this.selectors.calNext.click();
            else await this.selectors.calPrev.click();
        }
        await this.selectors.calendarDay(iso).click();
    }

    /**
     * Picks a 24-hour HH:MM time in the custom 12-hour AM/PM time popover, or clears to All Day when empty.
     * @param fieldKey - Time field key (evTime).
     * @param hhmm - 24-hour time string such as '07:15' or '17:00', or '' to clear.
     */
    async pickTime(fieldKey: string, hhmm: string) {
        await this.selectors.timeTrigger(fieldKey).click();
        if (!hhmm) {
            await this.selectors.timeClear.click();
            return;
        }
        const [hRaw, mRaw] = hhmm.split(':').map(Number);
        const period = hRaw >= 12 ? 'PM' : 'AM';
        const hour12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
        await this.selectors.timePeriod(period).click();
        await this.selectors.timeHour(hour12).click();
        await this.selectors.timeMinute(mRaw).click();
        await this.selectors.timeDone.click();
    }
}
