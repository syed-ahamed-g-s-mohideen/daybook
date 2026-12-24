import { expect, type Page } from '@playwright/test';
import selectors from './selectors';

type NewEvent = { title: string; date: string; time?: string; repeat?: string; until?: string };

/** The coming days and the form that adds to them. */
export class SchedulePage {
    readonly selectors: ReturnType<typeof selectors>;

    constructor(private readonly page: Page) {
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/schedule');

    /**
     * @param event - What to add.
     */
    async addEvent({ title, date, time, repeat, until }: NewEvent) {
        await this.selectors.titleInput.fill(title);
        await this.selectors.dateInput.fill(date);
        if (time) await this.selectors.timeInput.fill(time);
        if (repeat) await this.selectors.repeatSelect.selectOption(repeat);
        if (until) await this.selectors.endInput.fill(until);
        await this.selectors.addButton.click();
    }

    startFrom = (date: string) => this.selectors.fromInput.fill(date);

    deleteEvent = (title: string, date: string) => this.selectors.deleteEntry(title, date).click();

    /**
     * @param title - Event title.
     * @param dates - Every date it must be listed on, in order.
     */
    async verifyDates(title: string, dates: string[]) {
        await expect(this.selectors.entry(title)).toHaveText(dates.map((date) => new RegExp(date)));
    }
}
