import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import selectors from './selectors';

type NewEvent = {
    title: string;
    date?: string;
    time?: string;
    repeat?: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
};

/** Chapter 03 — Schedule: recurring series and 30-day rolling agenda. */
export class SchedulePage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/schedule');

    /**
     * Opens + New Event modal, fills event fields, and saves.
     * @param event - Event details to save.
     */
    async addEvent({ title, date, time, repeat }: NewEvent) {
        await this.selectors.newEventBtn.click();
        await this.selectors.eventTitleInput.fill(title);
        if (date) await this.pickDate('evDate', date);
        if (time !== undefined) await this.pickTime('evTime', time);
        if (repeat) await this.pickSelect('repeat', repeat);
        await this.selectors.modalSubmit.click();
    }

    deleteEvent = (title: string, date?: string) => this.selectors.deleteAgenda(title, date).click();

    /**
     * Checks the dates of an event over all pages of the agenda.
     * @param title - Title of the event.
     * @param dates - Expected dates, in order.
     */
    async verifyDates(title: string, dates: string[]) {
        await expect(async () => {
            const rows = await this.readPages(this.selectors.agendaRow(title), 'schedule');
            expect(rows).toEqual(dates.map((date) => expect.stringContaining(date)));
        }).toPass({ timeout: 10_000 });
    }
}
