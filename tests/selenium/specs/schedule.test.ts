import { localDate } from '../../../shared/dates';
import { BookShell } from '../pages/bookShell/bookShell';
import { SchedulePage } from '../pages/schedulePage/schedulePage';
import { TodayPage } from '../pages/todayPage/todayPage';
import { useBrowser } from '../utils/hooks';

describe('Schedule and book shell', () => {
    const browser = useBrowser();

    // Test Description: events added via the Schedule modal (including the custom 12-hour time picker)
    // appear in Recurring Series and the 30-day agenda, persist across reload, edit and delete cleanly.
    it('adds, edits and deletes recurring and all-day events', async () => {
        const schedule = new SchedulePage(browser());

        await schedule.open();
        await schedule.addEvent({ title: 'Standup', repeat: 'daily', time: { period: 'AM', hour: 9, min: 30 } });
        await schedule.verifySeriesContains('Standup', ['09:30 AM', 'Daily']);
        await schedule.verifyAgendaContains('Standup');

        await schedule.addEvent({ title: 'Dentist', repeat: 'none' });
        await schedule.verifyAgendaContains('Dentist');

        await browser().navigate().refresh();
        await schedule.verifySeriesContains('Standup', ['09:30 AM', 'Daily']);
        await schedule.verifyAgendaContains('Dentist');

        await schedule.editSeries('Standup', 'Team Standup', true);
        await schedule.verifySeriesContains('Team Standup', ['All Day', 'Daily']);

        await schedule.deleteSeries('Team Standup');
        await schedule.deleteFromAgenda('Dentist');
        await schedule.verifyAgendaEmpty();
    });

    // Test Description: the closed hardcover opens into Today, each new journal profile starts with an
    // isolated empty workspace and independent currency, and switching back restores the original data.
    it('opens the closed cover and isolates journal profiles and currency', async () => {
        const book = new BookShell(browser());
        const today = new TodayPage(browser());

        await book.verifyClosedFront();
        await book.openFromCover();
        await today.verifyEmptyBanner();
        await today.addTask('Personal task', 'high');
        await today.verifyTasks([`Personal task Due ${localDate(new Date())} High`]);

        await book.createProfile('Work Ledger', '💼');
        await today.verifyEmptyBanner();
        await today.verifyTasks([]);

        await book.selectCurrency('USD');
        await today.verifyKpis('$0.00', '$0.00');

        await book.switchProfile('Personal Journal');
        await today.verifyTasks([`Personal task Due ${localDate(new Date())} High`]);
        await today.verifyKpis('₹0.00', '₹0.00');
    });
});
