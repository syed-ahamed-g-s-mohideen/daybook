import schedulePage from '@support/pages/schedulePage/schedulePage';
import { seed } from '@support/utils/api';
import { TODAY } from '@support/utils/dates';
import { failRequest } from '@support/utils/network';
import { TEST_TAG_REGRESSION, TEST_TAG_SMOKE } from '@support/utils/tags';

describe('Schedule', () => {
    /**
     * Test Description: Adds a weekly event with an end and a one-off all-day event, then deletes the series.
     */
    it('Adds events and deletes a repeating one', TEST_TAG_SMOKE, () => {
        schedulePage.open();
        schedulePage.verifyNothingPlanned();

        // --- Step 1: Add a weekly event that ends and an all-day event ---
        schedulePage.add({ title: 'Swimming', time: '07:00', repeat: 'weekly', until: '2026-01-29' });
        schedulePage.add({ title: 'Holiday', date: '2026-01-20' });
        schedulePage.verifyEntries([
            '2026-01-1507:00SwimmingWeekly',
            '2026-01-20All dayHoliday',
            '2026-01-2207:00SwimmingWeekly',
            '2026-01-2907:00SwimmingWeekly',
        ]);

        // --- Step 2: The delete buttons say which one removes a whole series ---
        schedulePage.verifyDeleteLabel('Swimming on 2026-01-22 and every repeat');
        schedulePage.verifyDeleteLabel('Holiday on 2026-01-20');

        // --- Step 3: Delete from one date, which removes the whole series ---
        schedulePage.delete('Swimming on 2026-01-22 and every repeat');
        schedulePage.verifyEntries(['2026-01-20All dayHoliday']);
    });

    /**
     * Test Description: Verifies the last day of the 30, the order within a day, and emptying the start date.
     */
    it('Shows 30 days from the chosen date', TEST_TAG_REGRESSION, () => {
        seed('events', { title: 'Evening', start: '2026-02-13', time: '19:00', repeat: 'none' });
        seed('events', { title: 'Morning', start: '2026-02-13', time: '06:00', repeat: 'none' });
        seed('events', { title: 'Too far', start: '2026-02-14', repeat: 'none' });

        schedulePage.open();
        schedulePage.verifyFrom(TODAY);
        schedulePage.verifyEntries(['2026-02-1306:00Morning', '2026-02-1319:00Evening']);

        schedulePage.showFrom('2026-02-14');
        schedulePage.verifyEntries(['2026-02-14All dayToo far']);

        schedulePage.clearFrom();
        schedulePage.verifyFrom('');
        schedulePage.verifyEntries(['2026-02-1306:00Morning', '2026-02-1319:00Evening']);
        schedulePage.leaveFromBox();
        schedulePage.verifyFrom(TODAY);
    });

    /**
     * Test Description: Types a partial start date in a text box and verifies the list stays unchanged and blur restores it.
     */
    it('Ignores a partial start date until it is complete', TEST_TAG_REGRESSION, () => {
        seed('events', { title: 'Boundary', start: '2026-02-13', repeat: 'none' });

        schedulePage.open();
        schedulePage.verifyEntries(['2026-02-13All dayBoundary']);
        schedulePage.useTextBoxForFrom();
        schedulePage.typeFrom('2026-02');
        schedulePage.verifyEntries(['2026-02-13All dayBoundary']);

        schedulePage.leaveFromBox();
        schedulePage.verifyFrom(TODAY);
    });

    const repeats = [
        {
            description: 'a daily event up to its last date',
            event: { start: '2026-01-01', repeat: 'daily', end: '2026-01-17' },
            from: TODAY,
            rows: ['2026-01-15', '2026-01-16', '2026-01-17'].map((date) => `${date}All dayPlanDaily`),
        },
        {
            description: 'the 31st on the last day of February',
            event: { start: '2026-01-31', repeat: 'monthly' },
            from: '2026-02-01',
            rows: ['2026-02-28All dayPlanMonthly'],
        },
        {
            description: 'the 31st again in March',
            event: { start: '2026-01-31', repeat: 'monthly' },
            from: '2026-03-02',
            rows: ['2026-03-31All dayPlanMonthly'],
        },
        {
            description: '29 February in a common year',
            event: { start: '2024-02-29', repeat: 'yearly' },
            from: '2026-02-15',
            rows: ['2026-02-28All dayPlanYearly'],
        },
    ];

    repeats.forEach(({ description, event, from, rows }) => {
        /**
         * Test Description: Verifies the dates a repeating event is listed on.
         */
        it(`Lists ${description}`, TEST_TAG_REGRESSION, () => {
            seed('events', { title: 'Plan', ...event });

            schedulePage.open();
            schedulePage.showFrom(from);
            schedulePage.verifyEntries(rows);
        });
    });

    /**
     * Test Description: Ends an event before it starts and verifies the reason and that the form keeps the values.
     */
    it('Refuses an event that ends before it starts', TEST_TAG_REGRESSION, () => {
        schedulePage.open();
        schedulePage.fillForm({ title: 'Course', repeat: 'daily', until: '2026-01-01' });
        schedulePage.submit();

        schedulePage.verifyError('end: is before the start');
        schedulePage.verifyTitleKept('Course');
        schedulePage.verifyNothingPlanned();
    });

    /**
     * Test Description: Edits an event, cancels once, updates its title and clears optional time and end date.
     */
    it('Edits an event and clears time and end date', TEST_TAG_REGRESSION, () => {
        seed('events', { title: 'Sync', start: TODAY, time: '10:00', repeat: 'weekly', end: '2026-01-29' });

        schedulePage.open();
        schedulePage.edit('Sync on 2026-01-15 and every repeat');
        schedulePage.cancel();
        schedulePage.verifyEntries([
            '2026-01-1510:00SyncWeekly',
            '2026-01-2210:00SyncWeekly',
            '2026-01-2910:00SyncWeekly',
        ]);

        schedulePage.edit('Sync on 2026-01-15 and every repeat');
        schedulePage.setTitle('Standup');
        schedulePage.clearTime();
        schedulePage.clearUntil();
        schedulePage.submit();
        schedulePage.verifyEntries([
            '2026-01-15All dayStandupWeekly',
            '2026-01-22All dayStandupWeekly',
            '2026-01-29All dayStandupWeekly',
            '2026-02-05All dayStandupWeekly',
            '2026-02-12All dayStandupWeekly',
        ]);
    });

    /**
     * Test Description: Paginates a daily schedule with 10 entries per page and resets to page 1 when the start date changes.
     */
    it('Paginates a busy 30-day schedule and resets on start date change', TEST_TAG_REGRESSION, () => {
        seed('events', { title: 'Stand-up', start: TODAY, time: '09:30', repeat: 'daily' });

        schedulePage.open();
        schedulePage.verifyPage('Page 1 of 3', 10);

        schedulePage.nextPage();
        schedulePage.verifyPage('Page 2 of 3', 10);

        schedulePage.prevPage();
        schedulePage.verifyPage('Page 1 of 3', 10);

        schedulePage.nextPage();
        schedulePage.showFrom('2026-01-20');
        schedulePage.verifyPage('Page 1 of 3', 10);
    });

    /**
     * Test Description: Fails the load of the list and verifies the message.
     */
    it('Says why the schedule cannot be loaded', TEST_TAG_REGRESSION, () => {
        failRequest('GET', '/api/agenda', 'Could not load the schedule');

        schedulePage.open();
        schedulePage.verifyError('Could not load the schedule');
    });
});
