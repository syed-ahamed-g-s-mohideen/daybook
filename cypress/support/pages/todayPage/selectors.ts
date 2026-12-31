const selectors = {
    emptyBanner: '[data-test="empty-banner"]',
    loadSample: '[data-test="load-sample"]',
    kpiSpent: '[data-test="kpi-spent"]',
    kpiReceived: '[data-test="kpi-received"]',
    kpiFigure: 'p:nth-child(2)', // amount under the heading of a card
    billsCard: '[data-test="bills-card"]',
    billRow: '[data-test="bill-row"]',
    stampPaid: '[data-test="stamp-paid"]',
    tasksCard: '[data-test="tasks-card"]',
    taskRow: '[data-test="task-row"]',
    seeAllTasks: '[data-test="see-all-tasks"]',
    openTasks: '[data-test="todo-open"]', // open tasks of the To-do list
    open: {
        bill: '[data-test="open-bill-modal"]',
        task: '[data-test="open-task-modal"]',
        tx: '[data-test="open-tx-modal"]',
        event: '[data-test="open-ev-modal"]',
    },
    schedCard: '[data-test="today-schedule-card"]',
    eventRow: '[data-test="today-event-row"]',
    /**
     * Finds the edit button of one of today's events.
     * @param title - Its title, as shown.
     * @returns The selector.
     */
    editEvent: (title: string) => `[data-test="today-event-row"] [aria-label="Edit ${title}"]`,
    /**
     * Finds the delete button of one of today's events.
     * @param title - Its title, as shown.
     * @returns The selector.
     */
    deleteEvent: (title: string) => `[data-test="today-event-row"] [aria-label="Delete ${title}"]`,
};

export default selectors;
