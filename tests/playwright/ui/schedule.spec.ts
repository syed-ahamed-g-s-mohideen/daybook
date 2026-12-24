import { SchedulePage } from '@pw/pages/schedulePage/schedulePage';
import { TODAY } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';

// Test Description: a weekly event appears on each of its dates in the coming 30 days.
test('a weekly event is listed on every week', { tag: '@smoke' }, async ({ page }) => {
    const schedule = new SchedulePage(page);
    await schedule.open();

    await schedule.addEvent({ title: 'Swimming', date: TODAY, time: '07:15', repeat: 'weekly' });

    await schedule.verifyDates('Swimming', ['2026-06-10', '2026-06-17', '2026-06-24', '2026-07-01', '2026-07-08']);
    await expect(schedule.selectors.entry('Swimming').first()).toContainText('07:15');
    await expect(schedule.selectors.titleInput).toHaveValue('');
});

// Test Description: "repeat until" stops the event, and one without a time says all day.
test('a repeating event stops on its last date', { tag: '@regression' }, async ({ page }) => {
    const schedule = new SchedulePage(page);
    await schedule.open();

    await schedule.addEvent({ title: 'Workshop', date: TODAY, repeat: 'daily', until: '2026-06-12' });

    await schedule.verifyDates('Workshop', ['2026-06-10', '2026-06-11', '2026-06-12']);
    await expect(schedule.selectors.entry('Workshop').first()).toContainText('All day');
});

// Test Description: an end date before the start is refused and nothing is added.
test('an event ending before it starts is refused', { tag: '@regression' }, async ({ page }) => {
    const schedule = new SchedulePage(page);
    await schedule.open();

    await schedule.addEvent({ title: 'Backwards', date: TODAY, repeat: 'daily', until: '2026-06-01' });

    await expect(schedule.selectors.error).toHaveText('end: is before the start');
    await expect(schedule.selectors.entries).toHaveCount(0);
});

// Test Description: deleting one date of a repeating event removes the whole event.
test('deleting an entry removes the event', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('events', { title: 'Walk', start: TODAY, repeat: 'daily' });
    const schedule = new SchedulePage(page);
    await schedule.open();

    await schedule.deleteEvent('Walk', '2026-06-12');

    await expect(schedule.selectors.entries).toHaveCount(0);
    await expect(schedule.selectors.agenda).toContainText('Nothing is planned.');
    expect(await api.list('events')).toEqual([]);
});

// Test Description: the delete button of a repeating event warns that every date goes; a one-off's does not.
test('the delete button says when every repeat goes', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('events', { title: 'Walk', start: TODAY, repeat: 'weekly' });
    await api.add('events', { title: 'Check-up', start: TODAY, repeat: 'none' });
    const schedule = new SchedulePage(page);
    await schedule.open();

    await expect(schedule.selectors.deleteEntry('Walk', TODAY)).toHaveAccessibleName(
        `Delete Walk on ${TODAY} and every repeat`,
    );
    await expect(schedule.selectors.deleteEntry('Check-up', TODAY)).toHaveAccessibleName(`Delete Check-up on ${TODAY}`);
});

// Test Description: moving the start of the list shows a different 30 days.
test('the list can start on another day', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('events', { title: 'Renewal', start: '2026-09-01', repeat: 'none' });
    const schedule = new SchedulePage(page);
    await schedule.open();
    await expect(schedule.selectors.agenda).toContainText('Nothing is planned.');

    await schedule.startFrom('2026-08-25');

    await schedule.verifyDates('Renewal', ['2026-09-01']);
});

// Test Description: after one failed load, a later good load should clear the message.
test('clears the error once the list loads again', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('events', { title: 'Walk', start: TODAY, repeat: 'none' });
    const failure = { status: 500, json: { error: 'Something went wrong' } };
    await page.route('**/api/agenda**', (route) => route.fulfill(failure), { times: 1 });
    const schedule = new SchedulePage(page);
    await schedule.open();
    await expect(schedule.selectors.error).toBeVisible();

    await schedule.startFrom('2026-06-01');
    await schedule.verifyDates('Walk', [TODAY]);

    await expect(schedule.selectors.error).toBeHidden();
});
