const selectors = {
    received: '[data-test=income] p', // Total received
    spent: '[data-test=expense] p', // Total spent
    leftOver: '[data-test=net] p', // Received less spent
    toPay: '[data-test=to-pay] p', // Unpaid recurring expenses
    category: '[data-test=categories] li', // Category and amount
    due: '[data-test=due] li', // Name, date, amount and state
    markPaid: './/button[.="Mark paid"]', // XPath, inside a due row
    recurringCost: '[data-test=recurring-cost]', // Monthly and yearly cost
};

export default selectors;
