import { expect, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import { type EntryOptions, type EventForm } from '../../../forms';
import { optionLabel, shownTime } from '../../../format';
import selectors from './selectors';

type SectionExpectations = { count?: number; paidCount?: number; text?: string | string[] };

type TodayEvent = { title: string; time: string; repeat: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly' };

type KpiExpectations = {
    isEmpty?: boolean;
    spent?: string;
    received?: string;
    spentNote?: string;
    receivedNote?: string;
};

/**
 * The first page: today's totals, bills, tasks, and events.
 */
export class TodayPage extends BookShell {
    override readonly selectors: ReturnType<typeof selectors>;

    /**
     * Binds the Today page to a browser page.
     * @param page - Page that shows the book.
     */
    constructor(page: Page) {
        super(page);
        this.selectors = selectors(page);
    }

    /**
     * Fills the empty app with sample data, or follows a link of the page.
     * @param actions - What to press.
     * @param actions.sample - Loads the sample data.
     * @param actions.seeAllTasks - Opens the To-do page.
     * @example await todayPage.configureToday({ sample: true });
     */
    async configureToday({ sample, seeAllTasks }: { sample?: boolean; seeAllTasks?: boolean }) {
        if (sample) {
            await this.selectors.loadSampleBtn.click();
            await expect(this.selectors.emptyBanner).toBeHidden();
        }
        if (seeAllTasks) {
            await this.reveal(this.selectors.seeAllTasks);
            await this.selectors.seeAllTasks.click();
            await expect(this.page).toHaveURL(/#\/tasks$/);
        }
    }

    /**
     * Changes an event listed under Today's schedule and saves it.
     * @param title - Its name now.
     * @param config - The fields to change; the others stay.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example await today.editEvent('Dinner', { title: 'Late dinner', time: '' });
     */
    async editEvent(title: string, config: EventForm, { submit = {} }: EntryOptions = {}) {
        await this.reveal(this.selectors.editEvent(title));
        await this.selectors.editEvent(title).click();
        await this.modal.checkDialog({ heading: 'Edit Event' });
        await this.modal.checkEventForm({ title });
        await this.modal.configureEvent(config);
        if (submit) await this.modal.submit(submit);
    }

    /**
     * Deletes an event listed under Today's schedule and waits until it is gone.
     * @param title - Name of the event.
     */
    async deleteEvent(title: string) {
        await this.reveal(this.selectors.deleteEvent(title));
        await this.selectors.deleteEvent(title).click();
        await expect(this.selectors.deleteEvent(title)).toHaveCount(0);
    }

    /**
     * Checks one event of today's schedule.
     * @param event - The event as it should be listed.
     * @param event.title - Name of the event.
     * @param event.time - Time as HH:MM, or an empty string for the whole day.
     * @param event.repeat - How often it comes back.
     * @example await today.checkEvent({ title: 'Stand-up', time: '09:30', repeat: 'daily' });
     */
    async checkEvent({ title, time, repeat }: TodayEvent) {
        await this.reveal(this.selectors.eventRow(title));
        const often = repeat === 'none' ? '' : optionLabel(repeat);

        await expect(this.selectors.eventRow(title)).toHaveText(`${shownTime(time)}${title}${often}`);
    }

    /**
     * Checks the monthly spent and received totals and optional helper notes.
     * @param expected - Totals and their notes.
     * @param expected.isEmpty - Whether the page offers to load sample data.
     * @param expected.spent - Amount spent this month.
     * @param expected.received - Amount received this month.
     * @param expected.spentNote - Line under the amount spent.
     * @param expected.receivedNote - Line under the amount received.
     * @example await today.checkToday({ spent: '₹2,750.00', received: '₹60,000.00' });
     */
    async checkToday(expected: KpiExpectations) {
        const figure = this.selectors.kpiFigure;

        if (expected.isEmpty !== undefined)
            await expect(this.selectors.emptyBanner).toBeVisible({ visible: expected.isEmpty });
        if (expected.spent !== undefined)
            await expect(this.selectors.kpiSpent.locator(figure)).toHaveText(expected.spent);
        if (expected.spentNote !== undefined) await expect(this.selectors.kpiSpent).toContainText(expected.spentNote);
        if (expected.received !== undefined)
            await expect(this.selectors.kpiReceived.locator(figure)).toHaveText(expected.received);
        if (expected.receivedNote !== undefined)
            await expect(this.selectors.kpiReceived).toContainText(expected.receivedNote);
    }

    /**
     * Checks a card of the Today page.
     * @param section - Card to check.
     * @param expected - Only what is given is checked.
     * @param expected.count - Number of rows.
     * @param expected.paidCount - Number of paid stamps.
     * @param expected.text - Text to find in the card.
     * @example await today.checkSection('schedule', { text: 'No events scheduled.' });
     */
    async checkSection(section: 'bills' | 'tasks' | 'schedule', { count, paidCount, text }: SectionExpectations) {
        const cards = {
            bills: this.selectors.billsCard,
            tasks: this.selectors.tasksCard,
            schedule: this.selectors.scheduleCard,
        };
        const rows = {
            bills: this.selectors.billRows,
            tasks: this.selectors.taskRows,
            schedule: this.selectors.eventRows,
        };

        await this.reveal(cards[section]);
        if (count !== undefined) await expect(rows[section]).toHaveCount(count);
        if (paidCount !== undefined) await expect(this.selectors.stampPaid).toHaveCount(paidCount);
        for (const item of [text ?? []].flat()) await expect(cards[section]).toContainText(item);
    }
}
