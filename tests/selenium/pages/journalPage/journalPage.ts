import { By } from 'selenium-webdriver';
import { MOODS } from '../../../../shared/schemas';
import { optionLabel, shownDate } from '../../../format';
import { type JournalExpected, type JournalForm, verifyJournalOptions } from '../../../forms';
import {
    click,
    fill,
    verifyContains,
    verifyCount,
    verifyShows,
    verifyText,
    visible,
    waitFor,
    waitGone,
} from '../../utils/element';
import { BookShell } from '../bookShell/bookShell';
import selectors from './selectors';

/**
 * The journal: one day to write on, and the days before.
 */
export class JournalPage extends BookShell {
    /**
     * Opens the journal from the book's front cover and waits for its writing lines.
     */
    async open() {
        await this.turnBook({ open: 'front' });
        await this.goTo('journal');
        await visible(this.driver, selectors.text);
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
            await click(this.driver, selectors.entry(open));
            await verifyText(this.driver, selectors.date, shownDate(open));
        }
        if (days !== undefined) await this.turnDays(days);
        if (today !== undefined) {
            await click(this.driver, selectors.today);
            await this.verifyEnabled(selectors.today, false);
        }
        if (mood !== undefined) await this.pressMood(mood);
        if (text !== undefined) {
            await fill(this.driver, selectors.text, text);
            await verifyShows(this.driver, () => this.readValue(), text);
        }
        if (leave !== undefined) await this.driver.executeScript('document.activeElement.blur();');
        if (retry !== undefined) await click(this.driver, selectors.retry);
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
     * @example await journal.checkJournal({ status: 'Saved' });
     */
    async checkJournal(expected: JournalExpected) {
        const { date, weekday, text, mood, status, listed, entry, failed, canGoForward, isHeadingFocused } = expected;

        if (date !== undefined) await verifyText(this.driver, selectors.date, date);
        if (weekday !== undefined) await verifyText(this.driver, selectors.weekday, weekday);
        if (text !== undefined) await verifyShows(this.driver, () => this.readValue(), text);
        if (mood !== undefined) await this.checkMood(mood);
        if (status !== undefined) await verifyText(this.driver, selectors.status, status);
        if (listed !== undefined) await this.checkListed(listed);
        if (entry !== undefined) await this.checkEntry(entry);
        if (failed === false) await waitGone(this.driver, selectors.failed);
        else if (failed !== undefined) await verifyContains(this.driver, selectors.failed, failed);
        if (canGoForward !== undefined) {
            await this.verifyEnabled(selectors.next, canGoForward);
            await this.verifyEnabled(selectors.today, canGoForward);
        }
        if (isHeadingFocused !== undefined) {
            /**
             * Reads whether the heading has the focus.
             * @returns True when it has.
             */
            const read = () =>
                this.driver.executeScript<boolean>(
                    'return document.activeElement === document.querySelector(arguments[0]);',
                    selectors.weekday,
                );

            await verifyShows(this.driver, read, isHeadingFocused);
        }
    }

    /**
     * Reads the words of the day.
     * @returns What the writing lines hold.
     */
    private async readValue() {
        return (await visible(this.driver, selectors.text)).getAttribute('value');
    }

    /**
     * Presses a mood and waits for it to change.
     * @param mood - The mood.
     */
    private async pressMood(mood: string) {
        /**
         * Reads whether the word is ringed.
         * @returns Its aria-pressed value.
         */
        const read = async () => (await visible(this.driver, selectors.mood(mood))).getAttribute('aria-pressed');
        const wasPicked = (await read()) === 'true';

        await click(this.driver, selectors.mood(mood));
        await verifyShows(this.driver, read, String(!wasPicked));
    }

    /**
     * Presses an arrow once for each day, waiting for the date to change.
     * @param days - Days to move, back when negative.
     */
    private async turnDays(days: number) {
        const arrow = days < 0 ? selectors.prev : selectors.next;
        /**
         * Reads the date of the day.
         * @returns It, as shown.
         */
        const read = async () => (await visible(this.driver, selectors.date)).getText();

        for (let turn = 0; turn < Math.abs(days); turn += 1) {
            const before = await read();

            await click(this.driver, arrow);
            await waitFor(this.driver, async () => (await read()) !== before || undefined, 'The date did not change');
        }
    }

    /**
     * Waits for a button to be usable or not.
     * @param css - The button.
     * @param isEnabled - What it should be.
     */
    private async verifyEnabled(css: string, isEnabled: boolean) {
        await verifyShows(this.driver, async () => (await visible(this.driver, css)).isEnabled(), isEnabled);
    }

    /**
     * Checks which word is ringed.
     * @param picked - The mood, or "none".
     */
    private async checkMood(picked: string) {
        for (const mood of MOODS) {
            /**
             * Reads whether the word is ringed.
             * @returns Its aria-pressed value.
             */
            const read = async () => (await visible(this.driver, selectors.mood(mood))).getAttribute('aria-pressed');

            await verifyShows(this.driver, read, String(mood === picked));
        }
    }

    /**
     * Checks the dates of the earlier days in sight.
     * @param dates - Each as YYYY-MM-DD, newest first.
     */
    private async checkListed(dates: string[]) {
        await verifyCount(this.driver, selectors.entries, dates.length);
        /**
         * Reads the names of the rows.
         * @returns The name of each, in order.
         */
        const read = async () => {
            const rows = await this.driver.findElements(By.css(selectors.entries));
            return Promise.all(rows.map((row) => row.getAttribute('data-test')));
        };

        await verifyShows(
            this.driver,
            read,
            dates.map((date) => `entry-${date}`),
        );
    }

    /**
     * Checks what one earlier day shows.
     * @param expected - The day.
     * @param expected.date - Its date as YYYY-MM-DD.
     * @param expected.text - Words it shows.
     * @param expected.mood - Mood it names.
     */
    private async checkEntry({ date, text, mood }: NonNullable<JournalExpected['entry']>) {
        await verifyContains(this.driver, selectors.entry(date), shownDate(date));
        if (text !== undefined) await verifyContains(this.driver, selectors.entry(date), text);
        if (mood !== undefined) await verifyContains(this.driver, selectors.entry(date), optionLabel(mood));
    }
}
