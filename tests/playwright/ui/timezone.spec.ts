import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { expect, test } from '@pw/fixtures/test';

const ZONES = [
    { name: 'Asia/Kolkata', timezoneId: 'Asia/Kolkata', instant: '2026-06-09T20:00:00Z' },
    { name: 'America/New_York', timezoneId: 'America/New_York', instant: '2026-06-11T02:00:00Z' },
];

for (const { name, timezoneId, instant } of ZONES) {
    test.describe(name, () => {
        test.use({ timezoneId });

        // Test Description: uses the browser's local calendar day, not the UTC day, for today's events and saved payments.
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
            await today.open();

            await expect(today.selectors.scheduleCard).toContainText('Local day event');
            await expect(today.selectors.scheduleCard).not.toContainText('Tomorrow event');

            await expect(today.selectors.billRow('Rent')).toContainText('Due 2026-06-10');
            await today.pay('Rent');

            await expect(today.selectors.billRow('Rent')).toContainText('Due 2026-06-10');
            await expect(today.selectors.billRow('Rent')).toContainText('PAID ✓');
            expect(await api.list('transactions')).toMatchObject([{ note: 'Rent', date: '2026-06-10' }]);
        });
    });
}
