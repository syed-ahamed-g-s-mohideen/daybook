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
});
