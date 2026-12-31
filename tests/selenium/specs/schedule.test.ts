import { BookShell } from '../pages/bookShell/bookShell';
import { SchedulePage } from '../pages/schedulePage/schedulePage';
import { TasksPage } from '../pages/tasksPage/tasksPage';
import { TodayPage } from '../pages/todayPage/todayPage';
import { readBrowserLocalDay } from '../utils/browser';
import { useBrowser } from '../utils/hooks';

describe('Schedule and book shell', () => {
    const browser = useBrowser();

    // Test Description: events added via the Schedule modal (including the custom 12-hour time picker)
    // appear in Recurring Series and the 30-day agenda, persist across reload, edit and delete cleanly.
    it('adds, edits and deletes recurring and all-day events', async () => {
        const schedule = new SchedulePage(browser());

        await schedule.open();
        const today = await readBrowserLocalDay(browser());

        await schedule.addEvent({ title: 'Standup', repeat: 'daily', time: '09:30' });
        await schedule.checkSeries({ series: [{ title: 'Standup', time: '09:30', repeat: 'daily' }] });
        await schedule.checkAgenda({ entries: [{ date: today, time: '09:30', title: 'Standup' }] });

        await schedule.addEvent({ title: 'Dentist', repeat: 'none' });
        await schedule.checkAgenda({ entries: [{ date: today, time: '', title: 'Dentist' }] });

        await browser().navigate().refresh();
        await schedule.checkSeries({ series: [{ title: 'Standup', time: '09:30', repeat: 'daily' }] });
        await schedule.checkAgenda({ entries: [{ date: today, time: '', title: 'Dentist' }] });

        await schedule.editEvent('Standup', { title: 'Team Standup', time: '' });
        await schedule.checkSeries({ series: [{ title: 'Team Standup', time: '', repeat: 'daily' }] });
        await schedule.checkAgenda({ entries: [{ date: today, time: '', title: 'Team Standup' }] });

        await schedule.configureSchedule({ remove: { title: 'Team Standup', from: 'series' } });
        await schedule.checkSeries({ series: [] });
        await schedule.checkAgenda({ count: 1 });
        await schedule.configureSchedule({ remove: { title: 'Dentist', from: 'agenda' } });
        await schedule.checkAgenda({ count: 0 });
    });

    // Test Description: the closed hardcover opens into Today, each new journal profile starts with an
    // isolated empty workspace and independent currency, and switching back restores the original data.
    it('opens the closed cover and isolates journal profiles and currency', async () => {
        const book = new BookShell(browser());
        const today = new TodayPage(browser());
        const tasks = new TasksPage(browser()); // Today lists the same task rows

        await book.checkBook({ isFrontCover: true });
        await book.turnBook({ open: 'front' });
        await book.checkBook({ isFrontCover: false });
        await today.checkToday({ isEmpty: true });
        const day = await readBrowserLocalDay(browser());
        await tasks.addTask({ title: 'Personal task', priority: 'high' });
        await tasks.checkTasks({ order: ['Personal task'] });
        await tasks.checkTask('Personal task', { priority: 'High', due: `Due ${day}` });

        await book.addProfile({ name: 'Work Ledger', icon: '💼' });
        await book.checkProfile({ label: 'Work Ledger', isMenuOpen: false });
        await today.checkToday({ isEmpty: true });
        await tasks.checkTasks({ count: 0, order: [] });

        await book.configureSettings({ currency: 'USD' });
        await today.checkToday({ spent: '$0.00', received: '$0.00' });

        await book.configureSettings({ profile: 'Personal Journal' });
        await tasks.checkTasks({ order: ['Personal task'] });
        await tasks.checkTask('Personal task', { priority: 'High', due: `Due ${day}` });
        await today.checkToday({ spent: '₹0.00', received: '₹0.00' });
    });
});
