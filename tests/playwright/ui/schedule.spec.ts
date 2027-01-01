import { SchedulePage } from '@pw/pages/schedulePage/schedulePage';
import { TODAY } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';

const WEEKLY = ['2026-06-10', '2026-06-17', '2026-06-24', '2026-07-01', '2026-07-08'];

// Test Description: a weekly event appears on each of its dates in the coming 30 days.
test('a weekly event is listed on every week', { tag: '@smoke' }, async ({ page }) => {
    const schedule = new SchedulePage(page);
    await schedule.visit('/schedule');

    await schedule.addEvent({ title: 'Swimming', date: TODAY, time: '07:15', repeat: 'weekly' });

    await schedule.checkAgenda({ dates: { title: 'Swimming', on: WEEKLY }, text: '07:15 AM' });
    await schedule.checkSeries({ series: [{ title: 'Swimming', time: '07:15', repeat: 'weekly' }] });
});

// Test Description: an event without a time shows All Day on the agenda.
test('an untimed event shows All Day', { tag: '@regression' }, async ({ page, api }) => {
    const schedule = new SchedulePage(page);
    await schedule.visit('/schedule');

    await schedule.addEvent({ title: 'Workshop', date: TODAY, repeat: 'daily' });

    await schedule.checkSeries({ series: [{ title: 'Workshop', time: '', repeat: 'daily' }] });
    await schedule.reveal(schedule.selectors.agendaRow('Workshop'));
    await expect(schedule.selectors.agendaRow('Workshop').first()).toHaveText(`${TODAY}All DayWorkshop`);
    await schedule.checkAgenda({ pager: /1\/\d+/ });
    expect(await api.list('events')).toMatchObject([{ title: 'Workshop', start: TODAY, repeat: 'daily' }]);
});

// Test Description: deleting an entry from the agenda removes the whole repeating event.
test('deleting an entry removes the event', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('events', { title: 'Walk', start: TODAY, repeat: 'daily' });
    const schedule = new SchedulePage(page);
    await schedule.visit('/schedule');

    await schedule.configureSchedule({ remove: { title: 'Walk', from: 'agenda', date: '2026-06-12' } });

    await schedule.checkAgenda({ count: 0, text: 'No upcoming events', pager: false });
    await schedule.checkSeries({ count: 0 });
    expect(await api.list('events')).toEqual([]);
});

// Test Description: an edit shows in the series and agenda.
test('an event can be edited', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('events', { title: 'Stand-up', start: TODAY, time: '09:30', repeat: 'weekly' });
    const schedule = new SchedulePage(page);
    await schedule.visit('/schedule');

    await schedule.openEvent('Stand-up', 'series');
    await schedule.modal.checkEventForm({ date: TODAY, time: '09:30', repeat: 'weekly', until: '' });
    await schedule.modal.configureEvent({ title: 'Sync', time: '10:00', until: '2026-06-24' });
    await schedule.modal.submit();

    await schedule.checkSeries({
        series: [{ title: 'Sync', time: '10:00', repeat: 'weekly', until: '2026-06-24' }],
    });
    await schedule.checkAgenda({
        entries: ['2026-06-10', '2026-06-17', '2026-06-24'].map((date) => ({ date, time: '10:00', title: 'Sync' })),
    });
});

// Test Description: paging through the 30-day agenda moves to subsequent occurrences.
test('the agenda pager turns sub-pages', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('events', { title: 'Check-in', start: TODAY, repeat: 'daily' });
    const schedule = new SchedulePage(page);
    await schedule.visit('/schedule');

    await schedule.checkAgenda({ pager: /1\/\d+/, text: TODAY });
    await schedule.configureSchedule({ turn: 'next' });
    await schedule.checkAgenda({ pager: /2\/\d+/ });
    await expect(schedule.selectors.agendaRows.first()).not.toContainText(TODAY);
    await schedule.configureSchedule({ turn: 'prev' });
    await expect(schedule.selectors.agendaRows.first()).toContainText(TODAY);
});

// Test Description: Try again reloads the schedule.
test('clears the error once the list loads again', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('events', { title: 'Walk', start: TODAY, repeat: 'none' });
    const failure = { status: 500, json: { error: 'Something went wrong' } };
    await page.route('**/api/agenda**', (route) => route.fulfill(failure), { times: 1 });
    const schedule = new SchedulePage(page);
    await schedule.visit('/schedule');
    await schedule.checkPage({ error: 'Something went wrong' });

    await schedule.retry();

    await schedule.checkAgenda({ entries: [{ date: TODAY, time: '', title: 'Walk' }] });
    await schedule.checkPage({ error: false });
});
