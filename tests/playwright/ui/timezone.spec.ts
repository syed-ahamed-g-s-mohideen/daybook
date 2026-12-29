import { TodayPage } from '@pw/pages/todayPage/todayPage';
import { expect, test } from '@pw/fixtures/test';

const ZONES = [
    { name: 'Asia/Kolkata', timezoneId: 'Asia/Kolkata', instant: '2026-06-09T20:00:00Z' },
    { name: 'America/New_York', timezoneId: 'America/New_York', instant: '2026-06-11T02:00:00Z' },
];

for (const { name, timezoneId, instant } of ZONES) {
    test.describe(name, () => {
        test.use({ timezoneId });

        // Test Description: uses the browser's local calendar day, not the UTC day, for due tasks and saved payments.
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
            await api.add('todos', {
                title: 'Due in local zone',
                due: '2026-06-10',
                priority: 'normal',
                done: false,
            });
            await api.add('todos', {
                title: 'Due tomorrow',
                due: '2026-06-11',
                priority: 'normal',
                done: false,
            });

            const today = new TodayPage(page);
            await today.open();

            await expect(today.selectors.dueTasks).toContainText('Due in local zone');
            await expect(today.selectors.dueTasks).not.toContainText('Due tomorrow');

            await today.pay('Rent');

            await expect(today.selectors.payments).toContainText('No payment is due.');
            expect(await api.list('transactions')).toMatchObject([{ note: 'Rent', date: '2026-06-10' }]);
        });
    });
}
