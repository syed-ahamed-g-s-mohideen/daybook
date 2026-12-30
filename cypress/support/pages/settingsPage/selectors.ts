const selectors = {
    title: '[data-test=title]', // Page heading
    error: '[data-test=error]', // What went wrong
    status: '[data-test=status]', // What was just done
    currency: '[data-test=currency-select]', // Currency of every amount
    currencyLabel: '[data-test=currency] label', // Label of the currency select
    currencyNote: '#currency-note', // Note saying amounts are not converted
    sampleData: '[data-test=data] button:contains("Replace with sample data")', // Overwrites with made-up data
    deleteAll: '[data-test=data] button:contains("Delete everything")', // Empties the app
};

export default selectors;
