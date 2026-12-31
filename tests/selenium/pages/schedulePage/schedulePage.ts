import { type EntryOptions, type EventForm } from '../../../forms';
import { optionLabel, shownTime } from '../../../format';
import { BASE_URL } from '../../utils/browser';
import { click, contentsOf, verifyCount, verifyShows, visible, waitGone } from '../../utils/element';
import { BookShell } from '../bookShell/bookShell';
import selectors from './selectors';

type Series = { title: string; time: string; repeat: 'daily' | 'weekly' | 'monthly' | 'yearly' };

type Occurrence = { date: string; time: string; title: string };

/**
 * Schedule: recurring series and 30-day rolling agenda.
 */
export class SchedulePage extends BookShell {
    /**
     * Opens the Schedule page.
     */
    async open() {
        await this.driver.get(`${BASE_URL}/#/schedule`);
        await visible(this.driver, selectors.agendaCard);
    }

    /**
     * Adds an event.
     * @param config - The event, as ModalPage.configureEvent takes it.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await schedule.addEvent({ title: 'Standup', time: '09:30', repeat: 'daily' });
     */
    async addEvent(config: EventForm, { submit = {} }: EntryOptions = {}) {
        await click(this.driver, selectors.newEvent);
        await this.modal.configureEvent(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Opens an event of the list of repeating events and changes it.
     * @param title - Its name now.
     * @param config - The fields to change; the others stay.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await schedule.editEvent('Standup', { time: '' });
     */
    async editEvent(title: string, config: EventForm, { submit = {} }: EntryOptions = {}) {
        await click(this.driver, selectors.edit.series(title));
        await this.modal.checkDialog({ heading: 'Edit Event' });
        await this.modal.checkEventForm({ title });
        await this.modal.configureEvent(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Deletes an event, with all of its dates, and waits until it has left both lists.
     * @param actions - What to do.
     * @param actions.remove - The event.
     * @param actions.remove.title - Name of the event.
     * @param actions.remove.from - List whose button is pressed.
     * @example await schedule.configureSchedule({ remove: { title: 'Dentist', from: 'agenda' } });
     */
    async configureSchedule({ remove: { title, from } }: { remove: { title: string; from: 'series' | 'agenda' } }) {
        await click(this.driver, selectors.remove[from](title));
        await waitGone(this.driver, selectors.remove.series(title));
        await waitGone(this.driver, selectors.remove.agenda(title));
    }

    /**
     * Checks the list of repeating events.
     * @param expected - What the card should hold.
     * @param expected.series - Name, time and repetition of every row, from the top down.
     * @example await schedule.checkSeries({ series: [{ title: 'Standup', time: '09:30', repeat: 'daily' }] });
     */
    async checkSeries({ series }: { series: Series[] }) {
        const rows = series.map(({ title, time, repeat }) => `${title}${shownTime(time)} · ${optionLabel(repeat)}`);

        await verifyShows(this.driver, () => contentsOf(this.driver, selectors.seriesRow), rows);
    }

    /**
     * Checks the upcoming events.
     * @param expected - Only what is given is checked.
     * @param expected.count - Rows on the page.
     * @param expected.entries - Rows that must be among them.
     * @example await schedule.checkAgenda({ entries: [{ date: '2026-06-10', time: '', title: 'Dentist' }] });
     */
    async checkAgenda({ count, entries }: { count?: number; entries?: Occurrence[] }) {
        if (count !== undefined) await verifyCount(this.driver, selectors.agendaRow, count);
        if (entries) {
            const wanted = entries.map(({ date, time, title }) => `${date}${shownTime(time)}${title}`);
            /**
             * Reads the rows of the list as they are now.
             * @returns The rows.
             */
            const read = async () => {
                const rows = await contentsOf(this.driver, selectors.agendaRow);

                return wanted.filter((row) => rows.includes(row));
            };

            await verifyShows(this.driver, read, wanted);
        }
    }
}
