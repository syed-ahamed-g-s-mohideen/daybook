/**
 * What the sample data shows, in one place for the Cypress and Playwright specs.
 */
export const SAMPLE = {
    task: 'Renew the bike insurance',
    event: { title: 'Team stand-up', time: '09:30', repeat: 'daily' },
    rent: '₹15,000.00',
    music: '₹1,199.00',
} as const;

/**
 * Gives the totals of the sample month.
 * @param sign - Currency sign.
 * @returns Spent and received.
 */
export const sampleTotals = (sign = '₹') => ({ spent: `${sign}2,750.00`, received: `${sign}60,000.00` });
