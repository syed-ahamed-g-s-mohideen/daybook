/**
 * What the sample data shows, in one place for the Cypress and Playwright specs.
 */
export const SAMPLE = {
    task: 'Renew the bike insurance',
    event: { title: 'Team stand-up', time: '09:30', repeat: 'daily' },
    income: '₹60,000.00',
    rent: '₹15,000.00',
    rentDue: '2026-06-05',
    music: '₹1,199.00',
    musicPaise: 119_900,
    musicNextDue: '2026-06-16',
    toPay: '₹16,199.00',
} as const;

/**
 * Spending of the sample month, by the bills paid in the test.
 */
const SPENT = { none: '2,750.00', music: '3,949.00', rent: '17,750.00', both: '18,949.00' };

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
