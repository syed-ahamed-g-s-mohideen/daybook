const selectors = {
    newEvent: '[data-test="schedule-new-event"]',
    seriesCard: '[data-test="recurring-series-card"]',
    seriesRow: '[data-test="series-row"]',
    editSeries: (id: string) => `[data-test="edit-series-${id}"]`,
    delSeries: (id: string) => `[data-test="del-series-${id}"]`,
    agendaCard: '[data-test="agenda-card"]',
    agendaRow: '[data-test="agenda-row"]',
    editAgenda: (id: string) => `[data-test="edit-agenda-${id}"]`,
    delAgenda: (id: string) => `[data-test="del-agenda-${id}"]`,
    pager: '[data-test="pager-schedule"]',
    prevPage: '[data-test="subpage-prev-schedule"]',
    nextPage: '[data-test="subpage-next-schedule"]',
};

export default selectors;
