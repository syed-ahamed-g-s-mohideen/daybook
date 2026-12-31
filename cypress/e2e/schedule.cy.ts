import appPage from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import schedulePage from '@support/pages/schedulePage/schedulePage';
import { seed } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Chapter 03: Schedule', () => {
    /**
     * Test Description: Adds a repeating timed event and an all-day event, verifies series and agenda, edits, and deletes.
     */
    it('Adds, edits, and deletes events across series and 30-day agenda', TEST_TAG_SMOKE, () => {
        schedulePage.open();
        schedulePage.verifySeries({ text: 'No recurring events yet.' });
        schedulePage.verifyAgenda({ text: 'No upcoming events' });
        schedulePage.verifyAgenda({ pager: false });

        schedulePage.openNewEventModal();
        modalPage.fillEvent({ title: 'Swimming', repeat: 'weekly' });
        modalPage.pickTime('evTime', 'PM', 12, 30);
        modalPage.verifyEventTimeLabel('12:30 PM');
        modalPage.submit();

        schedulePage.openNewEventModal();
        modalPage.fillEvent({ title: 'Holiday', date: '2026-01-20', repeat: 'none' });
        modalPage.submit();

        schedulePage.verifySeries({ count: 1 });
        schedulePage.verifySeries({ text: 'Swimming' });
        schedulePage.verifyAgenda({ text: 'Holiday' });
        schedulePage.verifyAgenda({ text: '12:30 PM' });

        cy.request('/api/events').then(({ body }) => {
            const swim = body.find((e: { title: string }) => e.title === 'Swimming');
            const holiday = body.find((e: { title: string }) => e.title === 'Holiday');

            schedulePage.editSeries(swim.id);
            modalPage.verifyOpen('Edit Event');
            modalPage.fillEvent({ title: 'Lap Swimming' });
            modalPage.pickTime('evTime', 'PM', 6, 15);
            modalPage.submit();
            schedulePage.verifySeries({ text: 'Lap Swimming' });

            schedulePage.editAgenda(holiday.id);
            modalPage.fillEvent({ title: 'Bank Holiday' });
            modalPage.submit();
            schedulePage.verifyAgenda({ text: 'Bank Holiday' });

            schedulePage.deleteSeries(swim.id);
            schedulePage.verifySeries({ count: 0 });
            schedulePage.deleteAgenda(holiday.id);
            schedulePage.verifyAgenda({ text: 'No upcoming events' });
        });
    });

    /**
     * Test Description: Paginates a daily repeating event on PC (8/page), tablet (5/page), and phone (4/page).
     */
    it('Paginates 30-day rolling agenda across PC, tablet, and phone viewports', TEST_TAG_REGRESSION, () => {
        seed('events', { title: 'Daily Sync', start: TODAY, time: '09:30', repeat: 'daily' });

        schedulePage.open();
        schedulePage.verifyAgenda({ count: 8 });
        schedulePage.verifyAgenda({ pager: '1/4' });
        schedulePage.turnPage('next');
        schedulePage.verifyAgenda({ pager: '2/4' });
        schedulePage.turnPage('prev');
        schedulePage.verifyAgenda({ pager: '1/4' });

        cy.viewport(768, 1024);
        appPage.verifyMode('tablet');
        schedulePage.verifyAgenda({ count: 5 });

        cy.viewport(390, 844);
        appPage.verifyMode('phone');
        schedulePage.verifyAgenda({ count: 4 });
    });

    /**
     * Test Description: Moves the first day of the list to find an event two months ahead, deletes it there, and comes back to today.
     */
    it('Finds and deletes an event two months ahead', TEST_TAG_REGRESSION, () => {
        seed('events', { title: 'Dentist', start: '2026-03-16', repeat: 'none' }).then(({ id }) => {
            schedulePage.open();
            schedulePage.verifyAgenda({ text: 'No upcoming events' });

            modalPage.openCalendar('agendaFrom');
            modalPage.closeCalendar('agendaFrom');
            modalPage.openCalendar('agendaFrom');
            modalPage.shiftCalendarNext();
            modalPage.shiftCalendarNext();
            modalPage.pickCalendarDayDirect('2026-03-10');
            schedulePage.verifyAgenda({ count: 1, text: ['30 Days from 10 Mar 2026', 'Dentist'] });
            schedulePage.deleteAgenda(id);
            schedulePage.verifyAgenda({ count: 0 });
        });

        modalPage.pickCalendarToday('agendaFrom');
        schedulePage.verifyAgenda({ text: 'Upcoming 30 Days' });
    });

    /**
     * Test Description: An event on the 31st of every month falls on the last day of a shorter month.
     */
    it('Puts a monthly event of the 31st on the last day of February', TEST_TAG_REGRESSION, () => {
        seed('events', { title: 'Month end', start: '2026-01-31', repeat: 'monthly' });

        schedulePage.open();
        modalPage.openCalendar('agendaFrom');
        modalPage.shiftCalendarNext();
        modalPage.pickCalendarDayDirect('2026-02-10');

        schedulePage.verifyAgenda({ count: 1, text: '2026-02-28' });
    });

    /**
     * Test Description: Gives a repeating event a last day before its first one, and reads why that is refused.
     */
    it('Refuses an event that ends before it starts', TEST_TAG_REGRESSION, () => {
        schedulePage.open();
        schedulePage.openNewEventModal();
        modalPage.fillEvent({ title: 'Course', date: '2026-01-20', repeat: 'daily', until: '2026-01-10' });
        modalPage.submit();

        modalPage.verifyError('end: is before the start');
    });

    /**
     * Test Description: The list holds thirty days, today included, so the thirty-first day is not on it.
     */
    it('Lists thirty days, today included', TEST_TAG_REGRESSION, () => {
        seed('events', { title: 'Last day', start: '2026-02-13', repeat: 'none' });
        seed('events', { title: 'Day after', start: '2026-02-14', repeat: 'none' });

        schedulePage.open();

        schedulePage.verifyAgenda({ count: 1, text: 'Last day' });
    });

    /**
     * Test Description: Gives a daily event a last day, takes it off again, and makes it a single event.
     */
    it('Repeats an event until the chosen day', TEST_TAG_REGRESSION, () => {
        schedulePage.open();
        schedulePage.openNewEventModal();
        modalPage.fillEvent({ title: 'Course', date: TODAY, repeat: 'daily', until: '2026-01-17' });
        modalPage.submit();
        schedulePage.verifyAgenda({ count: 3 });
        schedulePage.verifySeries({ text: 'until 2026-01-17' });

        cy.request('/api/events').then(({ body }) => schedulePage.editSeries(body[0].id));
        modalPage.clearCalendarDate('evEnd');
        modalPage.submit();
        schedulePage.verifyAgenda({ count: 8 });

        cy.request('/api/events').then(({ body }) => schedulePage.editSeries(body[0].id));
        modalPage.fillEvent({ repeat: 'none' });
        modalPage.submit();
        schedulePage.verifyAgenda({ count: 1 });
        schedulePage.verifySeries({ count: 0 });
    });

    /**
     * Test Description: Every repeating event is listed, not only the first six.
     */
    it('Lists every repeating event', TEST_TAG_REGRESSION, () => {
        Array.from({ length: 9 }, (_, index) =>
            seed('events', { title: `Class ${index + 1}`, start: TODAY, repeat: 'weekly' }),
        );

        schedulePage.open();

        schedulePage.verifySeries({ count: 9, text: 'Class 9' });
    });
});
