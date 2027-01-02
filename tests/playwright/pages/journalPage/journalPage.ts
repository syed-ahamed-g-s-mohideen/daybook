import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import { MOODS } from '../../../../shared/schemas';
import { optionLabel, shownDate } from '../../../format';
import { type JournalExpected, type JournalForm, verifyJournalOptions } from '../../../forms';
import selectors from './selectors';

/**
 * The journal: one day to write on, and the days before.
 */
export class JournalPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    /**
     * Binds the journal to a browser page.
     * @param page - Page that shows the book.
     */
    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    /**
     * Goes to a day and writes on it.
     * @param config - Only what is given is done, in this order.
     * @param config.open - Date of an earlier day to pick from the list.
     * @param config.days - Days to move with the arrows, back when negative.
     * @param config.today - Goes back to today.
     * @param config.mood - Word to press; a picked mood is cleared.
     * @param config.text - Words of the day.
     * @param config.leave - Takes the focus out of the writing.
     * @param config.retry - Sends again what could not be saved.
     * @example await journal.configureJournal({ days: -1, mood: 'good', text: 'A calm day.' });
     */
    async configureJournal(config: JournalForm) {
        verifyJournalOptions(config);
        const { open, days, today, mood, text, leave, retry } = config;

        if (open !== undefined) {
            await this.reveal(this.selectors.entry(open));
            await this.selectors.entry(open).click();
            await expect(this.selectors.date).toHaveText(shownDate(open));
        }
        if ([days, today, mood, text, leave].some((wanted) => wanted !== undefined)) {
            await this.reveal(this.selectors.text);
        }
        if (days !== undefined) await this.turnDays(days);
        if (today !== undefined) {
            await this.selectors.today.click();
            await expect(this.selectors.today).toBeDisabled();
        }
        if (mood !== undefined) {
            const word = this.selectors.mood(mood);
            const wasPicked = (await word.getAttribute('aria-pressed')) === 'true';

            await word.click();
            await expect(word).toHaveAttribute('aria-pressed', String(!wasPicked));
        }
        if (text !== undefined) {
            await this.selectors.text.fill(text);
            await expect(this.selectors.text).toHaveValue(text);
        }
        if (leave !== undefined) {
            await this.selectors.text.blur();
            await expect(this.selectors.text).not.toBeFocused();
        }
        if (retry !== undefined) await this.selectors.retry.first().click();
    }

    /**
     * Checks the day that is open and the list of earlier days.
     * @param expected - Only what is given is checked.
     * @param expected.date - Date of the day, as shown.
     * @param expected.weekday - Its heading.
     * @param expected.text - Words of the day.
     * @param expected.mood - The picked mood, or "none".
     * @param expected.status - What the page says about saving.
     * @param expected.listed - Dates of the earlier days in sight, newest first.
     * @param expected.entry - What one earlier day shows.
     * @param expected.failed - Text of a day that is not saved, or false for none.
     * @param expected.canGoForward - Whether the next day and Today can be pressed.
     * @param expected.isHeadingFocused - Whether the heading of the day has the focus.
     * @example await journal.checkJournal({ date: '09 Jun 2026', status: 'Saved' });
     */
    async checkJournal(expected: JournalExpected) {
        const { date, weekday, text, mood, status, listed, entry, failed, canGoForward, isHeadingFocused } = expected;

        if (date !== undefined) await expect(this.selectors.date).toHaveText(date);
        if (weekday !== undefined) await expect(this.selectors.weekday).toHaveText(weekday);
        if (text !== undefined) await expect(this.selectors.text).toHaveValue(text);
        if (mood !== undefined) await this.checkMood(mood);
        if (status !== undefined) await expect(this.selectors.status).toHaveText(status);
        if (listed !== undefined) await this.checkListed(listed);
        if (entry !== undefined) await this.checkEntry(entry);
        if (failed === false) await expect(this.selectors.failed).toHaveCount(0);
        else if (failed !== undefined) await expect(this.selectors.failed).toContainText(failed);
        if (canGoForward !== undefined) {
            await expect(this.selectors.next).toBeEnabled({ enabled: canGoForward });
            await expect(this.selectors.today).toBeEnabled({ enabled: canGoForward });
        }
        if (isHeadingFocused === true) await expect(this.selectors.weekday).toBeFocused();
        if (isHeadingFocused === false) await expect(this.selectors.weekday).not.toBeFocused();
    }

    /**
     * Presses an arrow once for each day, waiting for the date to change.
     * @param days - Days to move, back when negative.
     */
    private async turnDays(days: number) {
        const arrow = days < 0 ? this.selectors.prev : this.selectors.next;

        for (let turn = 0; turn < Math.abs(days); turn += 1) {
            const before = await this.selectors.date.innerText();

            await arrow.click();
            await expect(this.selectors.date).not.toHaveText(before);
        }
    }

    /**
     * Checks which word is ringed.
     * @param picked - The mood, or "none".
     */
    private async checkMood(picked: string) {
        for (const mood of MOODS) {
            await expect(this.selectors.mood(mood)).toHaveAttribute('aria-pressed', String(mood === picked));
        }
    }

    /**
     * Checks the dates of the earlier days in sight.
     * @param dates - Each as YYYY-MM-DD, newest first.
     */
    private async checkListed(dates: string[]) {
        await this.reveal(this.selectors.entries);
        await expect(this.selectors.entries).toHaveCount(dates.length);
        for (const [index, date] of dates.entries()) {
            await expect(this.selectors.entries.nth(index)).toHaveAttribute('data-test', `entry-${date}`);
        }
    }

    /**
     * Checks what one earlier day shows.
     * @param expected - The day.
     * @param expected.date - Its date as YYYY-MM-DD.
     * @param expected.text - Words it shows.
     * @param expected.mood - Mood it names.
     */
    private async checkEntry({ date, text, mood }: NonNullable<JournalExpected['entry']>) {
        await this.reveal(this.selectors.entry(date));
        const row = this.selectors.entry(date);

        await expect(row).toContainText(shownDate(date));
        if (text !== undefined) await expect(row).toContainText(text);
        if (mood !== undefined) await expect(row).toContainText(optionLabel(mood));
    }
}
