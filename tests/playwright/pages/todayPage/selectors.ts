import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

const selectors = (page: Page) => ({
    ...shellSelectors(page),
    emptyBanner: page.locator('[data-test="empty-banner"]'), // shown when Today has no data
    loadSampleBtn: page.locator('[data-test="load-sample"]'), // loads sample data from empty banner
    spentKpi: page.locator('[data-test="kpi-spent"]'), // spent this month card
    receivedKpi: page.locator('[data-test="kpi-received"]'), // received this month card
    billsCard: page.locator('[data-test="bills-card"]'), // Bills Needing Action section
    billRows: page.locator('[data-test="bill-row"]'), // all recurring bill rows
    billRow: (name: string) => page.locator('[data-test="bill-row"]', { hasText: name }), // one bill row
    openBillModal: page.locator('[data-test="open-bill-modal"]'), // + Recurring button
    payBill: (name: string) =>
        page.locator('[data-test="bill-row"]', { hasText: name }).getByRole('button', { name: 'Mark Paid' }),
    editBill: (name: string) =>
        page
            .locator('[data-test="bill-row"]', { hasText: name })
            .getByRole('button', { name: 'Edit recurring payment' }),
    deleteBill: (name: string) =>
        page
            .locator('[data-test="bill-row"]', { hasText: name })
            .getByRole('button', { name: 'Delete recurring payment' }),
    tasksCard: page.locator('[data-test="tasks-card"]'), // Due Tasks section
    taskRows: page.locator('[data-test="task-row"]'), // visible task rows
    taskRow: (title: string) => page.locator('[data-test="task-row"]', { hasText: title }), // one task row
    taskCheckbox: (title: string) => page.locator('[data-test="task-row"]', { hasText: title }).getByRole('checkbox'),
    openTaskModal: page.locator('[data-test="open-task-modal"]'), // + Task button
    openTxModal: page.locator('[data-test="open-tx-modal"]'), // + Tx button
    editTask: (title: string) =>
        page.locator('[data-test="task-row"]', { hasText: title }).getByRole('button', { name: 'Edit task' }),
    deleteTask: (title: string) =>
        page.locator('[data-test="task-row"]', { hasText: title }).getByRole('button', { name: 'Delete task' }),
    scheduleCard: page.locator('[data-test="today-schedule-card"]'), // On Today's Schedule section
    eventRows: page.locator('[data-test="today-event-row"]'), // today's event rows
    eventRow: (title: string) => page.locator('[data-test="today-event-row"]', { hasText: title }),
    openEventModal: page.locator('[data-test="open-ev-modal"]'), // + Event button
    editEvent: (title: string) =>
        page.locator('[data-test="today-event-row"]', { hasText: title }).getByRole('button', { name: 'Edit event' }),
    deleteEvent: (title: string) =>
        page.locator('[data-test="today-event-row"]', { hasText: title }).getByRole('button', { name: 'Delete event' }),
    // Modal fields accessible from Today
    taskTitleInput: page.locator('[data-test="task-title"]'),
    billTitleInput: page.locator('[data-test="bill-title"]'),
    billAmountInput: page.locator('[data-test="bill-amount"]'),
    eventTitleInput: page.locator('[data-test="event-title"]'),
});

export default selectors;
