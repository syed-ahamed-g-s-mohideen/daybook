import appPage from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import schedulePage from '@support/pages/schedulePage/schedulePage';
import { seed } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Chapter 03: Schedule', () => {
    /**
     * Gives the coming dates of an event that lasts the whole day.
     * @param title - Name of the event.
     * @param dates - Days it falls on.
     * @returns The rows as they should be listed.
     */
    const wholeDays = (title: string, ...dates: string[]) => dates.map((date) => ({ date, time: '', title }));

    /**
     * Test Description: Adds a repeating timed event and an all-day event, verifies series and agenda, edits, and deletes.
     */
    it('Adds, edits, and deletes events across series and 30-day agenda', TEST_TAG_SMOKE, () => {
        appPage.visit('/schedule');
        schedulePage.checkSeries({ count: 0, text: 'No recurring events yet.' });
        schedulePage.checkAgenda({ count: 0, text: 'No upcoming events', pager: false });

        schedulePage.addEvent({ title: 'Swimming', time: '12:30', repeat: 'weekly' });
        schedulePage.addEvent({ title: 'Holiday', date: '2026-01-20', repeat: 'none' });

        /**
         * Describes the swimming lesson of one day as the agenda lists it.
         * @param date - Day as YYYY-MM-DD.
         * @returns The agenda row.
         */
        const swim = (date: string) => ({ date, time: '12:30', title: 'Swimming' });
        schedulePage.checkSeries({ count: 1, series: [{ title: 'Swimming', time: '12:30', repeat: 'weekly' }] });
        schedulePage.checkAgenda({
            entries: [
                swim(TODAY),
                ...wholeDays('Holiday', '2026-01-20'),
                swim('2026-01-22'),
                swim('2026-01-29'),
                swim('2026-02-05'),
                swim('2026-02-12'),
            ],
        });

        schedulePage.editEvent('Swimming', 'series', { title: 'Lap Swimming', time: '18:15' });
        schedulePage.checkSeries({ series: [{ title: 'Lap Swimming', time: '18:15', repeat: 'weekly' }] });

        schedulePage.editEvent('Holiday', 'agenda', { title: 'Bank Holiday' });
        schedulePage.checkAgenda({ count: 6, text: 'Bank Holiday' });

        schedulePage.configureSchedule({ remove: { title: 'Lap Swimming', from: 'series' } });
        schedulePage.checkSeries({ count: 0 });
        schedulePage.checkAgenda({ entries: wholeDays('Bank Holiday', '2026-01-20') });
        schedulePage.configureSchedule({ remove: { title: 'Bank Holiday', from: 'agenda' } });
        schedulePage.checkAgenda({ count: 0, text: 'No upcoming events' });
    });

    /**
     * Test Description: Paginates a daily repeating event on PC (8/page), tablet (5/page), and phone (4/page).
     */
    it('Paginates 30-day rolling agenda across PC, tablet, and phone viewports', TEST_TAG_REGRESSION, () => {
        seed('events', { title: 'Daily Sync', start: TODAY, time: '09:30', repeat: 'daily' });

        appPage.visit('/schedule');
        schedulePage.checkAgenda({ count: 8, pager: '1/4' });
        schedulePage.configureSchedule({ turn: 'next' });
        schedulePage.checkAgenda({ pager: '2/4' });
        schedulePage.configureSchedule({ turn: 'prev' });
        schedulePage.checkAgenda({ pager: '1/4' });

        cy.viewport(768, 1024);
        appPage.checkBook({ mode: 'tablet' });
        schedulePage.checkAgenda({ count: 5 });

        cy.viewport(390, 844);
        appPage.checkBook({ mode: 'phone' });
        schedulePage.checkAgenda({ count: 4 });
    });

    /**
     * Test Description: Moves the first day of the list to find an event two months ahead, deletes it there, and comes back to today.
     */
    it('Finds and deletes an event two months ahead', TEST_TAG_REGRESSION, () => {
        seed('events', { title: 'Dentist', start: '2026-03-16', repeat: 'none' });

        appPage.visit('/schedule');
        schedulePage.checkAgenda({ count: 0, text: 'No upcoming events' });

        modalPage.openCalendar('agendaFrom');
        modalPage.closeCalendar('agendaFrom');
        modalPage.chooseDate('agendaFrom', '2026-03-10');
        schedulePage.checkAgenda({ text: '30 Days from 10 Mar 2026', entries: wholeDays('Dentist', '2026-03-16') });
        schedulePage.configureSchedule({ remove: { title: 'Dentist', from: 'agenda' } });
        schedulePage.checkAgenda({ count: 0 });

        modalPage.pickCalendarToday('agendaFrom');
        schedulePage.checkAgenda({ text: 'Upcoming 30 Days' });
    });

    /**
     * Test Description: An event on the 31st of every month falls on the last day of a shorter month.
     */
    it('Puts a monthly event of the 31st on the last day of February', TEST_TAG_REGRESSION, () => {
        seed('events', { title: 'Month end', start: '2026-01-31', repeat: 'monthly' });

        appPage.visit('/schedule');
        modalPage.chooseDate('agendaFrom', '2026-02-10');

        schedulePage.checkAgenda({ entries: wholeDays('Month end', '2026-02-28') });
    });

    /**
     * Test Description: Gives a repeating event a last day before its first one, and reads why that is refused.
     */
    it('Refuses an event that ends before it starts', TEST_TAG_REGRESSION, () => {
        appPage.visit('/schedule');
        schedulePage.addEvent(
            { title: 'Course', date: '2026-01-20', repeat: 'daily', until: '2026-01-10' },
            { submit: { error: 'end: is before the start' } },
        );
        modalPage.dismiss({ by: 'cancel', discard: true });
        schedulePage.checkSeries({ count: 0 });
        schedulePage.checkAgenda({ count: 0 });
    });

    /**
     * Test Description: The list holds thirty days, today included, so the thirty-first day is not on it.
     */
    it('Lists thirty days, today included', TEST_TAG_REGRESSION, () => {
        seed('events', { title: 'Last day', start: '2026-02-13', repeat: 'none' });
        seed('events', { title: 'Day after', start: '2026-02-14', repeat: 'none' });

        appPage.visit('/schedule');

        schedulePage.checkAgenda({ entries: wholeDays('Last day', '2026-02-13') });
    });

    /**
     * Test Description: Gives a daily event a last day, takes it off again, and makes it a single event.
     */
    it('Repeats an event until the chosen day', TEST_TAG_REGRESSION, () => {
        appPage.visit('/schedule');
        schedulePage.addEvent({ title: 'Course', date: TODAY, repeat: 'daily', until: '2026-01-17' });
        schedulePage.checkAgenda({ entries: wholeDays('Course', TODAY, '2026-01-16', '2026-01-17') });
        schedulePage.checkSeries({ series: [{ title: 'Course', time: '', repeat: 'daily', until: '2026-01-17' }] });

        schedulePage.editEvent('Course', 'series', { until: '' });
        schedulePage.checkAgenda({ count: 8 });
        schedulePage.checkSeries({ series: [{ title: 'Course', time: '', repeat: 'daily' }] });

        schedulePage.editEvent('Course', 'series', { repeat: 'none' });
        schedulePage.checkAgenda({ entries: wholeDays('Course', TODAY) });
        schedulePage.checkSeries({ count: 0 });
    });

    /**
     * Test Description: Every repeating event is listed, not only the first six.
     */
    it('Lists every repeating event', TEST_TAG_REGRESSION, () => {
        Array.from({ length: 9 }, (_, index) =>
            seed('events', { title: `Class ${index + 1}`, start: TODAY, repeat: 'weekly' }),
        );

        appPage.visit('/schedule');

        schedulePage.checkSeries({ count: 9, text: 'Class 9' });
    });
});
