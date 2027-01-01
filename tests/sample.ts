/**
 * What the sample data shows, in one place for the Cypress and Playwright specs.
 */
export const SAMPLE = {
    task: 'Renew the bike insurance',
    event: { title: 'Team stand-up', time: '09:30', repeat: 'daily' as const },
    laterTask: 'Call the plumber',
    notes: [
        'Ideas for the weekend',
        'Book list',
        'Gift ideas',
        'Recipes to try',
        'Garden plan',
        'Home repairs',
        'Trip planning',
        'Films to watch',
        'Podcast list',
        'Wifi at home',
        'Running goals',
        'Desk setup',
        'Birthday plan',
        'Plant care',
        'Spare keys',
        'Questions for the bank',
        'Learning list',
        'Weekend walks',
        'Pantry stock',
        'Packing tips',
    ],
    note: 'Book list',
    entry: {
        text: 'Slept well. Cleared the inbox before lunch and walked home by the river.',
        mood: 'good' as const,
    },
    checklist: 'Packing',
    purchase: 'Weekly shop',
    bank: 'Bank',
    cash: 'Cash',
    bill: { rent: 'Rent', music: 'Music' },
    overdue: '1 Overdue',
    income: '₹60,000.00',
    rent: '₹15,000.00',
    rentDue: '2026-06-05',
    music: '₹1,199.00',
    musicPaise: 119_900,
    musicNextDue: '2026-06-16',
    toPay: '₹21,475.00',
    toPayAfterRent: '₹6,475.00',
    toPayNextMonth: '₹29,176.00',
    yearlyCost: '₹1,82,031.00',
    bankBalance: '₹71,390.00',
    dashboard: {
        netWorth: '₹1,09,540.00',
        cashFlow: '+₹44,540.00',
        categories: [
            { name: 'Groceries', amount: '₹3,150.00' },
            { name: 'Food', amount: '₹1,930.00' },
        ],
    },
    cashOnly: { netWorth: '₹600.00', cashFlow: '-₹1,400.00' },
};

/**
 * Spending of the sample month, by the bills paid in the test.
 */
const SPENT = { none: '15,460.00', music: '16,659.00', rent: '30,460.00', both: '31,659.00' };

/**
 * Gives the totals of the sample month.
 * @param options - What differs from fresh sample data.
 * @param options.sign - Currency sign.
 * @param options.paid - Bills paid since loading.
 * @returns Spent and received.
 */
export const sampleTotals = ({ sign = '₹', paid = 'none' }: { sign?: string; paid?: keyof typeof SPENT } = {}) => ({
    spent: `${sign}${SPENT[paid]}`,
    received: `${sign}60,000.00`,
});
