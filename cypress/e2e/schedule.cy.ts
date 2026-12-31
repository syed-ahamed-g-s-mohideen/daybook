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
        schedulePage.verifySeriesText('No recurring events yet.');
        schedulePage.verifyAgendaText('No upcoming events');
        schedulePage.verifyNoPager();

        schedulePage.openNewEventModal();
        schedulePage.fillEventForm({ title: 'Swimming', repeat: 'weekly' });
        modalPage.pickTime('evTime', 'PM', 12, 30);
        modalPage.verifyEventTimeLabel('12:30 PM');
        schedulePage.submitEvent();

        schedulePage.openNewEventModal();
        schedulePage.fillEventForm({ title: 'Holiday', date: '2026-01-20', repeat: 'none' });
        schedulePage.submitEvent();

        schedulePage.verifySeriesCount(1);
        schedulePage.verifySeriesText('Swimming');
        schedulePage.verifyAgendaText('Holiday');
        schedulePage.verifyAgendaText('12:30 PM');

        cy.request('/api/events').then(({ body }) => {
            const swim = body.find((e: { title: string }) => e.title === 'Swimming');
            const holiday = body.find((e: { title: string }) => e.title === 'Holiday');

            schedulePage.editSeries(swim.id);
            modalPage.verifyOpen('Edit Event');
            schedulePage.fillEventForm({ title: 'Lap Swimming' });
            modalPage.pickTime('evTime', 'PM', 6, 15);
            schedulePage.submitEvent();
            schedulePage.verifySeriesText('Lap Swimming');

            schedulePage.editAgenda(holiday.id);
            schedulePage.fillEventForm({ title: 'Bank Holiday' });
            schedulePage.submitEvent();
            schedulePage.verifyAgendaText('Bank Holiday');

            schedulePage.deleteSeries(swim.id);
            schedulePage.verifySeriesCount(0);
            schedulePage.deleteAgenda(holiday.id);
            schedulePage.verifyAgendaText('No upcoming events');
        });
    });

    /**
     * Test Description: Paginates a daily repeating event on PC (8/page), tablet (5/page), and phone (4/page).
     */
    it('Paginates 30-day rolling agenda across PC, tablet, and phone viewports', TEST_TAG_REGRESSION, () => {
        seed('events', { title: 'Daily Sync', start: TODAY, time: '09:30', repeat: 'daily' });

        schedulePage.open();
        schedulePage.verifyAgendaCount(8);
        schedulePage.verifyPagerText('1/4');
        schedulePage.nextPage();
        schedulePage.verifyPagerText('2/4');
        schedulePage.prevPage();
        schedulePage.verifyPagerText('1/4');

        appPage.setViewport(768, 1024);
        appPage.verifyMode('tablet');
        schedulePage.verifyAgendaCount(5);

        appPage.setViewport(390, 844);
        appPage.verifyMode('phone');
        schedulePage.verifyAgendaCount(4);
    });
});
