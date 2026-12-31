import modalPage from '../modalPage/modalPage';
import { type EventForm, type EntryOptions } from '../../../../tests/forms';
import { optionLabel, shownTime } from '../../../../tests/format';
import selectors from './selectors';

type TodayActions = { sample?: boolean; seeAllTasks?: boolean; isSaved?: boolean };
type SectionExpectations = {
    count?: number;
    paidCount?: number;
    text?: string | string[];
};

type TodayEvent = { title: string; time: string; repeat: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly' };

/**
 * The first page: today's totals, bills, tasks, and events.
 */
class TodayPage {
    /**
     * Fills the empty app with sample data, or follows a link of the page.
     * @param actions - What to press.
     * @param actions.sample - Loads the sample data.
     * @param actions.seeAllTasks - Opens the To-do page.
     * @param actions.isSaved - False to press without waiting for the result, for a change that is held or refused.
     * @example todayPage.configureToday({ sample: true });
     */
    configureToday({ sample, seeAllTasks, isSaved = true }: TodayActions) {
        if (sample) {
            cy.get(selectors.loadSample).click();
            if (isSaved) cy.get(selectors.emptyBanner).should('not.exist');
        }
        if (seeAllTasks) {
            cy.get(selectors.seeAllTasks).click();
            cy.get(selectors.openTasks).should('be.visible');
        }
    }

    /**
     * Opens one of today's events, changes it and saves it.
     * @param title - Name of the event.
     * @param config - The fields to change; the others stay.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example todayPage.editEvent('Dinner', { title: 'Late dinner', time: '' });
     */
    editEvent(title: string, config: EventForm, { submit = {} }: EntryOptions = {}) {
        cy.get(selectors.editEvent(title)).click();
        modalPage.checkDialog({ heading: 'Edit Event' });
        modalPage.checkEventForm({ title });
        modalPage.configureEvent(config);
        if (submit) modalPage.submit(submit);
    }

    /**
     * Deletes an event listed under Today's schedule and waits until it is gone.
     * @param title - Name of the event.
     */
    deleteEvent(title: string) {
        cy.get(selectors.deleteEvent(title)).click();
        cy.get(selectors.deleteEvent(title)).should('not.exist');
    }

    /**
     * Checks one event of today's schedule: its time, name and how often it comes back.
     * @param event - The event as it should be listed.
     * @param event.title - Name of the event.
     * @param event.time - Time as HH:MM, or an empty string for the whole day.
     * @param event.repeat - How often it comes back.
     * @example todayPage.checkEvent({ title: 'Stand-up', time: '09:30', repeat: 'daily' });
     */
    checkEvent({ title, time, repeat }: TodayEvent) {
        const often = repeat === 'none' ? '' : optionLabel(repeat);

        cy.get(selectors.editEvent(title))
            .parents(selectors.eventRow)
            .should('have.text', `${shownTime(time)}${title}${often}`);
    }

    /**
     * Checks the monthly spent and received totals and optional helper notes.
     * @param expected - Totals and the notes under them. Only what is given is checked.
     * @param expected.isEmpty - Whether the page offers to load sample data.
     * @param expected.spent - Amount spent this month.
     * @param expected.received - Amount received this month.
     * @param expected.spentNote - Line under the amount spent.
     * @param expected.receivedNote - Line under the amount received.
     */
    checkToday({
        isEmpty,
        spent,
        received,
        spentNote,
        receivedNote,
    }: {
        isEmpty?: boolean;
        spent?: string;
        received?: string;
        spentNote?: string;
        receivedNote?: string;
    }) {
        if (isEmpty !== undefined) cy.get(selectors.emptyBanner).should(isEmpty ? 'be.visible' : 'not.exist');
        if (spent !== undefined) cy.get(selectors.kpiSpent).find(selectors.kpiFigure).should('have.text', spent);
        if (spentNote !== undefined) cy.get(selectors.kpiSpent).should('contain.text', spentNote);
        if (received !== undefined) {
            cy.get(selectors.kpiReceived).find(selectors.kpiFigure).should('have.text', received);
        }
        if (receivedNote !== undefined) cy.get(selectors.kpiReceived).should('contain.text', receivedNote);
    }

    /**
     * Checks row counts, paid stamps, or visible text in the bills, tasks, or schedule card.
     * @param section - Card to check.
     * @param expected - Only what is given is checked.
     * @param expected.count - Number of rows.
     * @param expected.paidCount - Number of paid stamps.
     * @param expected.text - Text to find in the card.
     */
    checkSection(section: 'bills' | 'tasks' | 'schedule', { count, paidCount, text }: SectionExpectations) {
        const cardMap = {
            bills: selectors.billsCard,
            tasks: selectors.tasksCard,
            schedule: selectors.schedCard,
        };
        const rowMap = {
            bills: selectors.billRow,
            tasks: selectors.taskRow,
            schedule: selectors.eventRow,
        };
        if (count !== undefined) cy.get(rowMap[section]).should('have.length', count);
        if (paidCount !== undefined) cy.get(selectors.stampPaid).should('have.length', paidCount);
        if (text !== undefined) {
            const items = Array.isArray(text) ? text : [text];
            items.forEach((item) => cy.get(cardMap[section]).should('contain.text', item));
        }
    }
}

export default new TodayPage();
