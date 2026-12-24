const selectors = {
    title: '[data-test=title]', // Page heading
    error: '[data-test=error]', // What went wrong
    month: '[data-test=month]', // Month picker
    income: '[data-test=income] p', // "Received"
    expense: '[data-test=expense] p', // "Spent"
    net: '[data-test=net] p', // "Left over"
    toPay: '[data-test=to-pay] p', // "Still to pay"
    categories: '[data-test=categories]', // Spending by category
    categoryRow: '[data-test=categories] li', // One category
    bar: '.bar', // Share of the month's spending
    due: '[data-test=due]', // Recurring payments of the month
    dueRow: '[data-test=due] li', // One due date
    recurringCost: '[data-test=recurring-cost]', // What recurring payments cost
    yearRow: '[data-test=year] tbody tr', // One month of the year
    markPaid: 'button:contains("Mark paid")', // Inside a due date
    yearHeading: '[data-test=year] h2', // "Year" and its number
};

export default selectors;
