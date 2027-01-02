import modalPage from '../modalPage/modalPage';
import { type EventForm, type EntryOptions } from '../../../../tests/forms';
import { optionLabel, shownTime } from '../../../../tests/format';
import selectors from './selectors';

type Series = { title: string; time: string; repeat: 'daily' | 'weekly' | 'monthly' | 'yearly'; until?: string };

type ScheduleActions = { turn?: 'prev' | 'next'; remove?: { title: string; from: 'series' | 'agenda' } };
type EventOrigin = EntryOptions & { from?: 'schedule' | 'today' };
type Occurrence = { date: string; time: string; title: string };

type SeriesExpectations = { count?: number; text?: string | string[]; series?: Series[] };

type AgendaExpectations = {
    count?: number;
    text?: string | string[];
    pager?: string | false;
    entries?: Occurrence[];
};

/**
 * The schedule page: recurring series and upcoming events over the next 30 days.
 */
class SchedulePage {
    /**
     * Adds an event.
     * @param config - The event, as ModalPage.configureEvent takes it.
     * @param options - Where to start and how to finish.
     * @param options.from - Page whose button opens the form.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example schedulePage.addEvent({ title: 'Swimming', repeat: 'weekly' });
     */
    addEvent(config: EventForm, { from = 'schedule', submit = {} }: EventOrigin = {}) {
        cy.get(from === 'today' ? selectors.newEventFromToday : selectors.newEvent).click();
        modalPage.configureEvent(config);
        if (submit) modalPage.submit(submit);
    }

    /**
     * Opens the edit dialog of an event.
     * @param title - Name of the event.
     * @param from - List of series or of coming dates.
     */
    openEvent(title: string, from: 'series' | 'agenda') {
        cy.get(selectors.edit[from](title)).first().click();
        modalPage.checkDialog({ heading: 'Edit Event' });
        modalPage.checkEventForm({ title });
    }

    /**
     * Opens an event and changes it.
     * @param title - Title of the event.
     * @param from - List to open it from.
     * @param config - What to change.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example schedulePage.editEvent('Stand-up', 'series', { time: '10:00' });
     */
    editEvent(title: string, from: 'series' | 'agenda', config: EventForm, { submit = {} }: EntryOptions = {}) {
        this.openEvent(title, from);
        modalPage.configureEvent(config);
        if (submit) modalPage.submit(submit);
    }

    /**
     * Turns the pages of the coming events and deletes events.
     * @param actions - What to do, in this order.
     * @param actions.turn - Arrow of the list of coming events to press.
     * @param actions.remove - Title of the event and the list to delete from.
     * @example schedulePage.configureSchedule({ remove: { title: 'Walk', from: 'agenda' } });
     */
    configureSchedule({ turn, remove }: ScheduleActions) {
        if (turn !== undefined) cy.get(turn === 'prev' ? selectors.prevPage : selectors.nextPage).click();
        if (remove !== undefined) {
            const { title, from } = remove;
            cy.get(selectors.del[from](title)).first().click();
            cy.get(selectors.del.series(title)).should('not.exist');
            cy.get(selectors.del.agenda(title)).should('not.exist');
        }
    }

    /**
     * Checks the recurring series card.
     * @param expected - Only what is given is checked.
     * @param expected.count - Number of rows.
     * @param expected.text - Text to find in the card.
     * @param expected.series - Name, time, repetition and last day of rows.
     * @example schedulePage.checkSeries({ series: [{ title: 'Swimming', time: '12:30', repeat: 'weekly' }] });
     */
    checkSeries({ count, text, series }: SeriesExpectations) {
        if (count !== undefined) cy.get(selectors.seriesRow).should('have.length', count);
        if (text !== undefined) {
            const items = Array.isArray(text) ? text : [text];
            items.forEach((item) => cy.get(selectors.seriesCard).should('contain.text', item));
        }
        series?.forEach(({ title, time, repeat, until }) => {
            const end = until === undefined ? '' : ` · until ${until}`;

            cy.get(selectors.edit.series(title))
                .parents(selectors.seriesRow)
                .should('have.text', `${title}${shownTime(time)} · ${optionLabel(repeat)}${end}`);
        });
    }

    /**
     * Checks the upcoming events card.
     * @param expected - Only what is given is checked.
     * @param expected.count - Rows on the page.
     * @param expected.text - Text to find in the card.
     * @param expected.pager - Text of the pager, or false for none.
     * @param expected.entries - Every row of the page from the top down.
     * @example schedulePage.checkAgenda({ count: 8, pager: '1/4' });
     */
    checkAgenda({ count, text, pager, entries }: AgendaExpectations) {
        if (count !== undefined) cy.get(selectors.agendaRow).should('have.length', count);
        if (text !== undefined) {
            const items = Array.isArray(text) ? text : [text];
            items.forEach((item) => cy.get(selectors.agendaCard).should('contain.text', item));
        }
        switch (pager) {
            case undefined:
                break;
            case false:
                cy.get(selectors.pager).should('not.exist');
                break;
            default:
                cy.get(selectors.pager).should('have.attr', 'data-page', pager);
        }
        if (entries) {
            cy.get(selectors.agendaRow).should('have.length', entries.length);
            entries.forEach(({ date, time, title }, index) => {
                cy.get(selectors.agendaRow)
                    .eq(index)
                    .should('have.text', `${date}${shownTime(time)}${title}`);
            });
        }
    }
}

export default new SchedulePage();
