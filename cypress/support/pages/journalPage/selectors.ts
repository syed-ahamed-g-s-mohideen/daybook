const selectors = {
    page: '[data-test="day-page"]',
    weekday: '[data-test="day-heading"]',
    date: '[data-test="day-date"]',
    prev: '[data-test="day-prev"]',
    next: '[data-test="day-next"]',
    today: '[data-test="day-today"]',
    /**
     * Finds the word of a mood.
     * @param mood - The mood.
     * @returns The selector.
     */
    mood: (mood: string) => `[data-test="day-mood-${mood}"]`,
    text: '[data-test="day-text"]',
    status: '[data-test="day-status"]',
    failed: '[data-test="day-failed"]',
    retry: '[data-test="day-retry"]',
    entries: '[data-test="entry-row"] button', // earlier days in sight
    /**
     * Finds an earlier day in the list.
     * @param date - Its date as YYYY-MM-DD.
     * @returns The selector.
     */
    entry: (date: string) => `[data-test="entry-${date}"]`,
};

export default selectors;
