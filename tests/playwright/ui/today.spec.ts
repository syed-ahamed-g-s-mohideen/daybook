import { MoneyPage } from '@pw/pages/moneyPage/moneyPage';
import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { TODAY } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';

// Test Description: a new person loads the sample data and sees their day.
test('sample data fills an empty app', { tag: '@smoke' }, async ({ page }) => {
    const today = new TodayPage(page);
    await today.open();
    await expect(today.selectors.emptyBanner).toBeVisible();

    await today.loadSample();

    await expect(today.selectors.emptyBanner).toBeHidden();
    await today.verifyMonth('₹2,750.00', '₹60,000.00');
    await expect(today.selectors.tasksCard).toContainText('Renew the bike insurance');
    await expect(today.selectors.scheduleCard).toContainText('09:30 AM');
    await expect(today.selectors.scheduleCard).toContainText('Team stand-up');
    await expect(today.selectors.billRow('Music')).toContainText('₹1,199.00');
    await expect(today.selectors.billRow('Rent')).toContainText('₹15,000.00');
});

// Test Description: ticking a due task marks it done and persists it.
test('a due task can be ticked off', { tag: '@smoke' }, async ({ page, api }) => {
    await api.add('todos', { title: 'Return the books', due: TODAY, priority: 'high', done: false });
    const today = new TodayPage(page);
    await today.open();

    await today.finishTask('Return the books');

    await expect(today.selectors.taskCheckbox('Return the books')).toBeChecked();
    expect((await api.list('todos'))[0].done).toBe(true);
});

// Test Description: marking a coming payment paid records the spending and stamps it paid.
test('a coming payment can be marked paid', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const today = new TodayPage(page);
    await today.open();

    await today.pay('Music');

    await expect(today.selectors.billRow('Music').locator('[data-test="stamp-paid"]')).toHaveText('PAID ✓');
    await today.verifyMonth('₹3,949.00', '₹60,000.00');
    expect((await api.list('transactions')).at(-1)).toMatchObject({
        note: 'Music',
        amount: 119_900,
        date: TODAY,
        due: '2026-06-16',
        category: 'entertainment',
    });
});

// Test Description: today's events run in chronological order with All Day before timed events.
test('the day is laid out in order', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('todos', { title: 'Overdue task', due: '2026-06-01', priority: 'low', done: false });
    await api.add('events', { title: 'Dinner', start: TODAY, time: '20:00', repeat: 'none' });
    await api.add('events', { title: 'Holiday', start: TODAY, repeat: 'none' });
    const today = new TodayPage(page);
    await today.open();

    await expect(today.selectors.taskRow('Overdue task')).toBeVisible();
    await expect(today.selectors.eventRows.nth(0)).toContainText('All Day');
    await expect(today.selectors.eventRows.nth(0)).toContainText('Holiday');
    await expect(today.selectors.eventRows.nth(1)).toContainText('08:00 PM');
    await expect(today.selectors.eventRows.nth(1)).toContainText('Dinner');
});

// Test Description: cards with nothing to show explain themselves instead of staying blank.
test('empty cards explain themselves', { tag: '@regression' }, async ({ page, api }) => {
    await api.add('todos', { title: 'Only task', due: TODAY, priority: 'low', done: false });
    const today = new TodayPage(page);
    await today.open();

    await expect(today.selectors.scheduleCard).toContainText('No events scheduled.');
    await expect(today.selectors.billsCard).toContainText('No recurring bills');
    await expect(today.selectors.emptyBanner).toBeHidden();
});

// Test Description: paying a bill due next year from Today charges December and records the due date in January.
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

    await expect(today.selectors.billRow('January rent').locator('[data-test="stamp-paid"]')).toHaveText('PAID ✓');
    await today.verifyMonth('₹1,500.00', '₹0.00');

    const money = new MoneyPage(page);
    await money.open();
    await expect(money.selectors.ledgerRow('January rent')).toContainText('-₹1,500.00');
    expect((await api.list('transactions')).at(-1)).toMatchObject({
        note: 'January rent',
        date: '2026-12-29',
        due: '2027-01-03',
    });
});
