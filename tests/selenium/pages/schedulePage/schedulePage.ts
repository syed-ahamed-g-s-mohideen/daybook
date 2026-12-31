import { By, type WebDriver } from 'selenium-webdriver';
import { BASE_URL } from '../../utils/browser';
import { click, fill, selectBookOption, textsOf, verifyShows, visible, waitGone, withText } from '../../utils/element';
import selectors from './selectors';

type EventTime = { period: 'AM' | 'PM'; hour: number; min: number };

/** Chapter 03 — Schedule: recurring series and 30-day rolling agenda. */
export class SchedulePage {
    constructor(private readonly driver: WebDriver) {}

    async open() {
        await this.driver.get(`${BASE_URL}/#/schedule`);
        await visible(this.driver, selectors.agendaCard);
    }

    /**
     * Creates an event via the Schedule modal with optional repeat cadence and custom 12-hour time picker.
     * @param entry - Event details.
     * @param entry.title - Event title.
     * @param entry.repeat - Optional repeat cadence.
     * @param entry.time - Optional 12-hour time selection.
     */
    async addEvent(entry: {
        title: string;
        repeat?: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
        time?: EventTime;
    }) {
        await click(this.driver, selectors.newEvent);
        await visible(this.driver, selectors.modalForm);
        await fill(this.driver, selectors.eventTitle, entry.title);
        if (entry.time) {
            await click(this.driver, selectors.timeTrigger);
            await click(this.driver, selectors.timePeriod(entry.time.period));
            await click(this.driver, selectors.timeHour(entry.time.hour));
            await click(this.driver, selectors.timeMin(entry.time.min));
            await click(this.driver, selectors.timeDone);
        }
        if (entry.repeat) await selectBookOption(this.driver, 'repeat', entry.repeat);
        await click(this.driver, selectors.modalSubmit);
        await waitGone(this.driver, selectors.modalBackdrop);
        await withText(this.driver, selectors.agendaRow, entry.title);
    }

    /**
     * Edits an event from the Active Recurring Series card.
     * @param currentTitle - Current event title.
     * @param newTitle - Updated title.
     * @param clearTime - When true, clears the event time back to All Day.
     */
    async editSeries(currentTitle: string, newTitle: string, clearTime = false) {
        const row = await withText(this.driver, selectors.seriesRow, currentTitle);

        await row.findElement(By.css(selectors.editSeries)).click();
        await visible(this.driver, selectors.modalForm);
        await fill(this.driver, selectors.eventTitle, newTitle);
        if (clearTime) {
            await click(this.driver, selectors.timeTrigger);
            await click(this.driver, selectors.timeClear);
        }
        await click(this.driver, selectors.modalSubmit);
        await waitGone(this.driver, selectors.modalBackdrop);
        await withText(this.driver, selectors.seriesRow, newTitle);
    }

    /** @param title - Recurring event series to delete. */
    async deleteSeries(title: string) {
        const row = await withText(this.driver, selectors.seriesRow, title);

        await row.findElement(By.css(selectors.deleteSeries)).click();
    }

    /** @param title - One-off event row to delete from the 30-day agenda. */
    async deleteFromAgenda(title: string) {
        const row = await withText(this.driver, selectors.agendaRow, title);

        await row.findElement(By.css(selectors.deleteAgenda)).click();
    }

    /**
     * Verifies a recurring series row displays every expected text fragment.
     * @param title - Event title.
     * @param fragments - Expected substrings within the series row.
     */
    async verifySeriesContains(title: string, fragments: string[]) {
        await verifyShows(
            this.driver,
            async () => {
                const row = await withText(this.driver, selectors.seriesRow, title);
                const text = (await row.getText()).replace(/\s+/g, ' ');

                return fragments.every((fragment) => text.includes(fragment));
            },
            true,
        );
    }

    async verifyAgendaContains(title: string) {
        await withText(this.driver, selectors.agendaRow, title);
    }

    async verifyAgendaEmpty() {
        await verifyShows(this.driver, () => textsOf(this.driver, selectors.agendaRow), []);
    }
}
