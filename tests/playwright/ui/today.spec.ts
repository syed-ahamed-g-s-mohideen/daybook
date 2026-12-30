import { MoneyPage } from '@pw/pages/moneyPage/moneyPage';
import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { TODAY } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';

// Test Description: a new person loads the sample data and sees their day.
test('sample data fills an empty app', { tag: '@smoke' }, async ({ page }) => {
    const today = new TodayPage(page);
    await today.open();
    await expect(today.selectors.welcome).toBeVisible();

    await today.loadSample();

    await expect(today.selectors.welcome).toBeHidden();
    await today.verifyMonth('₹2,750.00', '₹60,000.00');
    await expect(today.selectors.dueTasks).toContainText('Renew the bike insurance');
    await expect(today.selectors.events).toContainText('09:30Team stand-up');
    await expect(today.selectors.payment('Music')).toContainText('₹1,199.00');
});

// Test Description: ticking a due task takes it off the list for good.
test('a due task can be ticked off', { tag: '@smoke' }, async ({ page, api }) => {
    await api.add('todos', { title: 'Return the books', due: TODAY, priority: 'high', done: false });
    const today = new TodayPage(page);
    await today.open();

    await today.finishTask('Return the books');

    await expect(today.selectors.dueTasks).toContainText('No task is due.');
    expect((await api.list('todos'))[0].done).toBe(true);
});

// Test Description: marking a coming payment paid records the spending and clears it.
test('a coming payment can be marked paid', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const today = new TodayPage(page);
    await today.open();

    await today.pay('Music');

    await expect(today.selectors.payments).toContainText('No payment is due.');
    await today.verifyMonth('₹3,949.00', '₹60,000.00');
    expect((await api.list('transactions')).at(-1)).toMatchObject({
        note: 'Music',
        amount: 119_900,
        date: TODAY,
        due: '2026-06-16',
        category: 'entertainment',
    });
});

// Test Description: overdue tasks show their date and events run from all day to late.
test('the day is laid out in order', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('todos', { title: 'Overdue', due: '2026-06-01', priority: 'low', done: false });
    await api.add('events', { title: 'Dinner', start: TODAY, time: '20:00', repeat: 'none' });
    await api.add('events', { title: 'Holiday', start: TODAY, repeat: 'none' });
    const today = new TodayPage(page);
    await today.open();

    await expect(today.selectors.dueTasks).toContainText('Overdue 2026-06-01');
    await expect(today.selectors.eventRows).toHaveText(['All dayHoliday', '20:00Dinner']);
});

// Test Description: cards with nothing to show say so instead of staying blank.
test('empty cards explain themselves', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('todos', { title: 'Only task', due: TODAY, priority: 'low', done: false });
    const today = new TodayPage(page);
    await today.open();

    await expect(today.selectors.events).toContainText('Nothing is planned.');
    await expect(today.selectors.payments).toContainText('No payment is due.');
    await expect(today.selectors.welcome).toBeHidden();
});

// Test Description: paying a bill due next year from Today charges December and settles January.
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
    await today.open();
    await today.verifyMonth('₹0.00', '₹0.00');

    await today.pay('January rent');

    await expect(today.selectors.payments).toContainText('No payment is due.');
    await today.verifyMonth('₹1,500.00', '₹0.00');

    const money = new MoneyPage(page);
    await money.open();
    await money.chooseMonth('2027-01');
    await expect(money.selectors.due('January rent')).toContainText('Paid');
    await expect(money.selectors.stillToPay).toContainText('₹0.00');
});
