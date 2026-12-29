const selectors = {
    title: '[data-test=title]', // Page heading
    error: '[data-test=error]', // What went wrong
    welcome: '[data-test=welcome]', // Shown while nothing is due, spent or received
    loadSample: '[data-test=load-sample]', // "Load sample data"
    spent: '[data-test=spent] p', // Spent this month
    income: '[data-test=income] p', // Received this month
    tasks: '[data-test=due-tasks]', // Due tasks
    events: '[data-test=events]', // Today's schedule
    eventRow: '[data-test=events] li', // One event of today
    payments: '[data-test=payments]', // Payments of the next 7 days
    paymentRow: '[data-test=payments] li', // One payment
    overduePayments: '[data-test=overdue-payments]', // Unpaid expenses before today
    overdueRow: '[data-test=overdue-payments] li', // One overdue payment
    taskRow: '[data-test=due-tasks] label', // One due task
    checkbox: 'input[type=checkbox]', // Tick of a task
    markPaid: 'button:contains("Mark paid")', // Inside a payment
};

export default selectors;
