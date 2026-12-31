const selectors = {
    newEvent: '[data-test="schedule-new-event"]',
    newEventFromToday: '[data-test="open-ev-modal"]',
    seriesCard: '[data-test="recurring-series-card"]',
    seriesRow: '[data-test="series-row"]',
    agendaCard: '[data-test="agenda-card"]',
    agendaRow: '[data-test="agenda-row"]',
    edit: {
        /**
         * Finds the edit button of a repeating event.
         * @param title - Its title, as shown.
         * @returns The selector.
         */
        series: (title: string) => `[data-test="series-row"] [aria-label="Edit ${title}"]`,
        /**
         * Finds the edit button of an event in the agenda.
         * @param title - Its title, as shown.
         * @returns The selector.
         */
        agenda: (title: string) => `[data-test="agenda-row"] [aria-label="Edit ${title}"]`,
    },
    del: {
        /**
         * Finds the delete button of a repeating event.
         * @param title - Its title, as shown.
         * @returns The selector.
         */
        series: (title: string) => `[data-test="series-row"] [aria-label="Delete ${title}"]`,
        /**
         * Finds the delete button of an event in the agenda.
         * @param title - Its title, as shown.
         * @returns The selector.
         */
        agenda: (title: string) => `[data-test="agenda-row"] [aria-label="Delete ${title}"]`,
    },
    pager: '[data-test="pager-schedule"]',
    prevPage: '[data-test="subpage-prev-schedule"]',
    nextPage: '[data-test="subpage-next-schedule"]',
};

export default selectors;
