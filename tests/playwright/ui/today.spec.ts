import { RecurringPage } from '@pw/pages/recurringPage/recurringPage';
import { SchedulePage } from '@pw/pages/schedulePage/schedulePage';
import { TasksPage } from '@pw/pages/tasksPage/tasksPage';
import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { TransactionsPage } from '@pw/pages/transactionsPage/transactionsPage';
import { TODAY } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';
import { SAMPLE, sampleTotals } from '../../sample';

// Test Description: a new person loads the sample data and sees their day.
test('sample data fills an empty app', { tag: '@smoke' }, async ({ page }) => {
    const today = new TodayPage(page);
    const bills = new RecurringPage(page);
    await today.visit();
    await today.checkToday({ isEmpty: true });

    await today.configureToday({ sample: true });

    await today.checkToday({ isEmpty: false });
    await today.checkToday(sampleTotals());
    await today.checkSection('tasks', { text: SAMPLE.task });
    await today.checkEvent(SAMPLE.event);
    await bills.checkBill(SAMPLE.bill.rent, { amount: SAMPLE.rent, isPaid: false });
    // A phone writes fewer payments on a page, so Music is on the next one there.
    await today.turnBook({ padPages: 1 });
    await bills.checkBill(SAMPLE.bill.music, { amount: SAMPLE.music, isPaid: false });
});

// Test Description: ticking a due task marks it done and persists it.
test('a due task can be ticked off', { tag: '@smoke' }, async ({ page, api }) => {
    await api.add('todos', { title: 'Return the books', due: TODAY, priority: 'high', done: false });
    const today = new TodayPage(page);
    const tasks = new TasksPage(page);
    await today.visit();
    await tasks.checkTask('Return the books', { done: false, priority: 'High', due: `Due ${TODAY}` });

    await tasks.configureTasks({ tick: ['Return the books'] });

    expect((await api.list('todos'))[0].done).toBe(true);
});

// Test Description: marking a coming payment paid records the spending and stamps it paid.
test('a coming payment can be marked paid', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const today = new TodayPage(page);
    const bills = new RecurringPage(page);
    await today.visit();

    await today.turnBook({ padPages: 1 });
    await bills.configureBills({ pay: [SAMPLE.bill.music] });
    await today.turnBook({ padPages: -1 });

    await today.checkToday(sampleTotals({ paid: 'music' }));
    // A paid bill goes to the end of the list, which is written on the next spread.
    await today.turnBook({ spreads: 1 });
    await bills.checkBill(SAMPLE.bill.music, { due: SAMPLE.musicNextDue, isPaid: true });
    expect((await api.list('transactions')).at(-1)).toMatchObject({
        note: SAMPLE.bill.music,
        amount: SAMPLE.musicPaise,
        date: TODAY,
        due: SAMPLE.musicNextDue,
        category: 'entertainment',
    });
});

// Test Description: All Day comes before timed events.
test('the day is laid out in order', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('todos', { title: 'Overdue task', due: '2026-06-01', priority: 'low', done: false });
    await api.add('events', { title: 'Dinner', start: TODAY, time: '20:00', repeat: 'none' });
    await api.add('events', { title: 'Holiday', start: TODAY, repeat: 'none' });
    const today = new TodayPage(page);
    const tasks = new TasksPage(page);
    await today.visit();

    await tasks.checkTask('Overdue task', { priority: 'Low', due: 'Late, due 2026-06-01' });
    await today.checkSection('schedule', { count: 2 });
    await expect(today.selectors.eventRows.nth(0)).toHaveText('All DayHoliday');
    await expect(today.selectors.eventRows.nth(1)).toHaveText('08:00 PMDinner');
});

// Test Description: cards with nothing to show explain themselves instead of staying blank.
test('empty cards explain themselves', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('todos', { title: 'Only task', due: TODAY, priority: 'low', done: false });
    const today = new TodayPage(page);
    await today.visit();

    await today.checkSection('schedule', { count: 0, text: 'No events scheduled.' });
    await today.checkSection('bills', { count: 0, text: 'No recurring bills' });
    await today.checkToday({ isEmpty: false });
});

// Test Description: next year's bill paid early keeps its due date.
test('a bill paid across the year boundary settles January', { tag: '@regression' }, async ({ page, api }) => {
    await page.clock.setFixedTime('2026-12-29T09:00:00Z');
    const { id: accountId } = await api.add('accounts', { name: 'Bank', type: 'bank', opening: 0 });
    await api.add('recurring', {
        name: 'January rent',
        kind: 'expense',
        amount: 150_000,
        accountId,
        category: 'rent',
        every: 'monthly',
        start: '2027-01-03',
    });
    const today = new TodayPage(page);
    const bills = new RecurringPage(page);
    await today.visit();
    await today.checkToday({ spent: '₹0.00', received: '₹0.00' });

    await bills.configureBills({ pay: ['January rent'] });

    await bills.checkBill('January rent', { due: '2027-01-03', isPaid: true });
    await today.checkToday({ spent: '₹1,500.00', received: '₹0.00' });

    const money = new TransactionsPage(page);
    await money.visit('/money');
    await money.checkTransaction('January rent', { amount: '-₹1,500.00', date: '2026-12-29', account: 'Bank' });
    expect((await api.list('transactions')).at(-1)).toMatchObject({
        note: 'January rent',
        date: '2026-12-29',
        due: '2027-01-03',
    });
});

// Test Description: Today adds, edits and deletes tasks and events.
test('entries added from Today can be changed there', { tag: '@regression' }, async ({ page, api }) => {
    const today = new TodayPage(page);
    const tasks = new TasksPage(page);
    await today.visit();

    await tasks.addTask({ title: 'Water the plants', priority: 'high' }, { submit: { heading: 'New Task' } });
    const schedule = new SchedulePage(page);
    await schedule.addEvent({ title: 'Call home', time: '18:15' }, { from: 'today', submit: { heading: 'New Event' } });
    await today.checkEvent({ title: 'Call home', time: '18:15', repeat: 'none' });

    await today.editEvent('Call home', { title: 'Call the bank', time: '' });
    await today.checkEvent({ title: 'Call the bank', time: '', repeat: 'none' });
    await today.deleteEvent('Call the bank');
    await tasks.configureTasks({ remove: ['Water the plants'] });

    await today.checkSection('schedule', { count: 0, text: 'No events scheduled.' });
    expect(await api.list('events')).toEqual([]);
    expect(await api.list('todos')).toEqual([]);
});
