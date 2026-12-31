import { RecurringPage } from '@pw/pages/recurringPage/recurringPage';
import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { expect, test } from '@pw/fixtures/test';

const ZONES = [
    { name: 'Asia/Kolkata', timezoneId: 'Asia/Kolkata', instant: '2026-06-09T20:00:00Z' },
    { name: 'America/New_York', timezoneId: 'America/New_York', instant: '2026-06-11T02:00:00Z' },
];

for (const { name, timezoneId, instant } of ZONES) {
    test.describe(name, () => {
        test.use({ timezoneId });

        // Test Description: today is the local day, not the UTC day.
        test('uses the local date for today and payments', { tag: '@regression' }, async ({ page, api }) => {
            await page.clock.setFixedTime(new Date(instant));
            const { id: accountId } = await api.add('accounts', { name: 'Bank', type: 'bank', opening: 0 });
            await api.add('recurring', {
                name: 'Rent',
                kind: 'expense',
                amount: 100_000,
                accountId,
                category: 'rent',
                every: 'monthly',
                start: '2026-06-10',
            });
            await api.add('events', {
                title: 'Local day event',
                start: '2026-06-10',
                time: '09:00',
                repeat: 'none',
            });
            await api.add('events', {
                title: 'Tomorrow event',
                start: '2026-06-11',
                time: '09:00',
                repeat: 'none',
            });

            const today = new TodayPage(page);
            const bills = new RecurringPage(page);
            await today.visit();

            await today.checkEvent({ title: 'Local day event', time: '09:00', repeat: 'none' });
            await today.checkSection('schedule', { count: 1 });
            await expect(today.selectors.scheduleCard).not.toContainText('Tomorrow event');

            await bills.checkBill('Rent', { due: '2026-06-10', isPaid: false });
            await bills.configureBills({ pay: ['Rent'] });

            await bills.checkBill('Rent', { due: '2026-06-10', isPaid: true });
            expect(await api.list('transactions')).toMatchObject([{ note: 'Rent', date: '2026-06-10' }]);
        });
    });
}
