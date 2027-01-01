import { BookShell } from '../pages/bookShell/bookShell';
import { SchedulePage } from '../pages/schedulePage/schedulePage';
import { TasksPage } from '../pages/tasksPage/tasksPage';
import { TodayPage } from '../pages/todayPage/todayPage';
import { addItems, readBrowserLocalDay } from '../utils/browser';
import { useBrowser } from '../utils/hooks';

describe('Schedule and book shell', () => {
    const browser = useBrowser();

    // Test Description: add, edit and delete events.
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

    // Test Description: the notebook turns page by page through a section, whose tab moves to the top.
    it('turns through the pages of a section on the notebook', async () => {
        const book = new BookShell(browser());
        const day = await readBrowserLocalDay(browser());

        await addItems(
            browser(),
            'events',
            Array.from({ length: 16 }, (_, index) => ({
                title: `Event ${index + 1}`,
                start: day,
                time: `${String(index + 8).padStart(2, '0')}:00`,
                repeat: 'none',
            })),
        );
        await browser().manage().window().setRect({ width: 768, height: 1024 });
        await browser().navigate().refresh();
        await book.turnBook({ open: 'front' });
        await book.goTo('schedule', 'pad');
        await book.checkPad({ openTab: 'schedule', bottomTabs: ['schedule', 'notes', 'money', 'journal'] });

        // The tab of Schedule goes over to the back with its first page, and comes back with it.
        await book.turnBook({ peel: 'next' });
        await book.checkPad({ bottomTabs: ['notes', 'money', 'journal'], heading: 'Upcoming 30 Days' });

        await book.turnBook({ peel: 'prev' });
        await book.checkPad({ openTab: 'schedule', heading: 'Routines & Highlights' });
    });

    // Test Description: the cover opens, and journals stay separate.
    it('opens the closed cover and isolates journal profiles and currency', async () => {
        const book = new BookShell(browser());
        const today = new TodayPage(browser());
        const tasks = new TasksPage(browser()); // Today lists the same task rows

        await book.checkBook({ cover: { front: true } });
        await book.turnBook({ open: 'front' });
        await book.checkBook({ cover: { front: false } });
        await today.checkToday({ isEmpty: true });
        const day = await readBrowserLocalDay(browser());
        await tasks.addTask({ title: 'Personal task', priority: 'high' });
        await tasks.checkTasks({ order: ['Personal task'] });
        await tasks.checkTask('Personal task', { priority: 'High', due: `Due ${day}` });

        await book.addProfile({ name: 'Work Ledger', icon: '💼' });
        await book.checkProfile({ label: 'Work Ledger', menuOpen: false });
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
