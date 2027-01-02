import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import { type EntryOptions, type EventForm } from '../../../forms';
import { optionLabel, shownTime } from '../../../format';
import selectors from './selectors';

type Series = { title: string; time: string; repeat: 'daily' | 'weekly' | 'monthly' | 'yearly'; until?: string };

type EventOrigin = EntryOptions & { from?: 'schedule' | 'today' };
type ScheduleActions = {
    turn?: 'prev' | 'next';
    remove?: { title: string; from: 'series' | 'agenda'; date?: string };
};
type Occurrence = { date: string; time: string; title: string };

type SeriesExpectations = { count?: number; text?: string | string[]; series?: Series[] };

type AgendaExpectations = {
    count?: number;
    text?: string | string[];
    pager?: string | RegExp | false;
    entries?: Occurrence[];
    dates?: { title: string; on: string[] };
};

/**
 * The schedule page: recurring series and upcoming events over the next 30 days.
 */
export class SchedulePage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    /**
     * Binds the schedule page to a browser page.
     * @param page - Page that shows the book.
     */
    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    /**
     * Adds an event.
     * @param config - The event, as ModalPage.configureEvent takes it.
     * @param options - Where to start and how to finish.
     * @param options.from - Page whose button opens the form.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await schedulePage.addEvent({ title: 'Swimming', repeat: 'weekly' });
     */
    async addEvent(config: EventForm, { from = 'schedule', submit = {} }: EventOrigin = {}) {
        await this.reveal(from === 'today' ? this.selectors.newEventFromToday : this.selectors.newEventBtn);
        await (from === 'today' ? this.selectors.newEventFromToday : this.selectors.newEventBtn).click();
        await this.modal.configureEvent(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Opens the edit dialog of an event.
     * @param title - Name of the event.
     * @param from - List of series or of coming dates.
     */
    async openEvent(title: string, from: 'series' | 'agenda') {
        await this.reveal(this.selectors.edit[from](title));
        await this.selectors.edit[from](title).first().click();
        await this.modal.checkDialog({ heading: 'Edit Event' });
        await this.modal.checkEventForm({ title });
    }

    /**
     * Opens an event and changes it.
     * @param title - Title of the event.
     * @param from - List to open it from.
     * @param config - What to change.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await schedulePage.editEvent('Stand-up', 'series', { time: '10:00' });
     */
    async editEvent(title: string, from: 'series' | 'agenda', config: EventForm, { submit = {} }: EntryOptions = {}) {
        await this.openEvent(title, from);
        await this.modal.configureEvent(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Turns the pages of the coming events and deletes events.
     * @param actions - What to do, in this order.
     * @param actions.turn - Arrow of the list of coming events to press.
     * @param actions.remove - Title, list and, if repeated, date of the event.
     * @example await schedulePage.configureSchedule({ remove: { title: 'Walk', from: 'agenda' } });
     */
    async configureSchedule({ turn, remove }: ScheduleActions) {
        if (turn !== undefined) {
            const position = this.selectors.pager;
            const before = (await position.getAttribute('data-page'))!;
            await (turn === 'prev' ? this.selectors.prevPage : this.selectors.nextPage).click();
            await expect(position).not.toHaveAttribute('data-page', before);
        }
        if (remove !== undefined) {
            const { title, from, date } = remove;
            const rows = from === 'agenda' ? this.selectors.agendaRow(title) : this.selectors.seriesRow(title);
            const row = date === undefined ? rows.first() : rows.filter({ hasText: date });
            await this.reveal(row);
            await row.getByRole('button', { name: `Delete ${title}`, exact: true }).click();
            await expect(this.selectors.remove.series(title)).toHaveCount(0);
            await expect(this.selectors.remove.agenda(title)).toHaveCount(0);
        }
    }

    /**
     * Checks the recurring series card.
     * @param expected - Only what is given is checked.
     * @param expected.count - Number of rows.
     * @param expected.text - Text to find in the card.
     * @param expected.series - Name, time, repetition and last day of rows.
     * @example await schedule.checkSeries({ series: [{ title: 'Swimming', time: '07:15', repeat: 'weekly' }] });
     */
    async checkSeries({ count, text, series }: SeriesExpectations) {
        await this.reveal(this.selectors.seriesCard);
        if (count !== undefined) await expect(this.selectors.seriesRows).toHaveCount(count);
        for (const item of [text ?? []].flat()) await expect(this.selectors.seriesCard).toContainText(item);
        for (const { title, time, repeat, until } of series ?? []) {
            const end = until === undefined ? '' : ` · until ${until}`;

            await expect(this.selectors.seriesRow(title)).toHaveText(
                `${title}${shownTime(time)} · ${optionLabel(repeat)}${end}`,
            );
        }
    }

    /**
     * Checks the upcoming events card.
     * @param expected - Only what is given is checked.
     * @param expected.count - Rows on the page.
     * @param expected.text - Text to find in the card.
     * @param expected.pager - Text of the pager, or false for none.
     * @param expected.entries - Every row of the page from the top down.
     * @param expected.dates - Every date of one event over all pages of the agenda.
     * @example await schedule.checkAgenda({ dates: { title: 'Swimming', on: ['2026-06-10', '2026-06-17'] } });
     */
    async checkAgenda({ count, text, pager, entries, dates }: AgendaExpectations) {
        await this.reveal(this.selectors.agendaCard);
        if (count !== undefined) await expect(this.selectors.agendaRows).toHaveCount(count);
        for (const item of [text ?? []].flat()) await expect(this.selectors.agendaCard).toContainText(item);
        switch (pager) {
            case undefined:
                break;
            case false:
                await expect(this.selectors.pager).toBeHidden();
                break;
            default:
                await expect(this.selectors.pager).toHaveAttribute('data-page', pager);
        }
        if (entries) {
            await expect(this.selectors.agendaRows).toHaveText(
                entries.map(({ date, time, title }) => `${date}${shownTime(time)}${title}`),
            );
        }
        if (dates) {
            await expect(async () => {
                const rows = await this.readPages(this.selectors.agendaRow(dates.title), 'schedule');
                expect(rows).toEqual(dates.on.map((date) => expect.stringContaining(date)));
            }).toPass({ timeout: 10_000 });
        }
    }
}
