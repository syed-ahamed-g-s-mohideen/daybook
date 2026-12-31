import { SchedulePage } from '@pw/pages/schedulePage/schedulePage';
import { TODAY } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';

// Test Description: a weekly event appears on each of its dates in the coming 30 days.
test('a weekly event is listed on every week', { tag: '@smoke' }, async ({ page }) => {
    const schedule = new SchedulePage(page);
    await schedule.open();

    await schedule.addEvent({ title: 'Swimming', date: TODAY, time: '07:15', repeat: 'weekly' });

    await schedule.verifyDates('Swimming', ['2026-06-10', '2026-06-17', '2026-06-24', '2026-07-01', '2026-07-08']);
    await expect(schedule.selectors.agendaRow('Swimming').first()).toContainText('07:15 AM');
    await expect(schedule.selectors.seriesRow('Swimming')).toContainText('Weekly');
});

// Test Description: an event without a time shows All Day on the agenda.
test('an untimed event shows All Day', { tag: '@regression' }, async ({ page }) => {
    const schedule = new SchedulePage(page);
    await schedule.open();

    await schedule.addEvent({ title: 'Workshop', date: TODAY, repeat: 'daily' });

    await expect(schedule.selectors.agendaRow('Workshop').first()).toContainText('All Day');
    await expect(schedule.selectors.pager).toBeVisible();
});

// Test Description: deleting an entry from the agenda removes the whole repeating event.
test('deleting an entry removes the event', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('events', { title: 'Walk', start: TODAY, repeat: 'daily' });
    const schedule = new SchedulePage(page);
    await schedule.open();

    await schedule.deleteEvent('Walk', '2026-06-12');

    await expect(schedule.selectors.agendaRows).toHaveCount(0);
    await expect(schedule.selectors.agendaCard).toContainText('No upcoming events');
    expect(await api.list('events')).toEqual([]);
});

// Test Description: editing an event updates it in both the series list and the 30-day agenda.
test('an event can be edited', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('events', { title: 'Stand-up', start: TODAY, time: '09:30', repeat: 'weekly' });
    const schedule = new SchedulePage(page);
    await schedule.open();

    await schedule.selectors.editSeries('Stand-up').click();
    await expect(schedule.selectors.modalHeading).toHaveText('Edit Event');
    await schedule.selectors.eventTitleInput.fill('Sync');
    await schedule.pickTime('evTime', '10:00');
    await schedule.selectors.modalSubmit.click();

    await expect(schedule.selectors.seriesRow('Sync')).toContainText('10:00 AM');
    await expect(schedule.selectors.agendaRow('Sync').first()).toContainText('10:00 AM');
});

// Test Description: paging through the 30-day agenda moves to subsequent occurrences.
test('the agenda pager turns sub-pages', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('events', { title: 'Check-in', start: TODAY, repeat: 'daily' });
    const schedule = new SchedulePage(page);
    await schedule.open();

    await expect(schedule.selectors.pager).toContainText(/1\/\d+/);
    await schedule.selectors.nextPage.click();
    await expect(schedule.selectors.pager).toContainText(/2\/\d+/);
});

// Test Description: after a failed load, clicking Try again reloads the schedule and clears the error.
test('clears the error once the list loads again', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('events', { title: 'Walk', start: TODAY, repeat: 'none' });
    const failure = { status: 500, json: { error: 'Something went wrong' } };
    await page.route('**/api/agenda**', (route) => route.fulfill(failure), { times: 1 });
    const schedule = new SchedulePage(page);
    await schedule.open();
    await expect(schedule.selectors.error).toBeVisible();

    await schedule.selectors.retryLoad.click();
    await schedule.verifyDates('Walk', [TODAY]);
    await expect(schedule.selectors.error).toBeHidden();
});
