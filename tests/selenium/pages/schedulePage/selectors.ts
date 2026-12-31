const selectors = {
    newEvent: '[data-test="schedule-new-event"]',
    seriesCard: '[data-test="recurring-series-card"]',
    seriesRow: '[data-test="series-row"]',
    editSeries: '[data-test^="edit-series-"]',
    deleteSeries: '[data-test^="del-series-"]',
    agendaCard: '[data-test="agenda-card"]',
    agendaRow: '[data-test="agenda-row"]',
    editAgenda: '[data-test^="edit-agenda-"]',
    deleteAgenda: '[data-test^="del-agenda-"]',
    modalBackdrop: '[data-test="modal-backdrop"]',
    modalForm: '[data-test="modal-form"]',
    modalSubmit: '[data-test="modal-submit"]',
    eventTitle: '[data-test="event-title"]',
    timeTrigger: '[data-test="time-evTime"]',
    timePeriod: (period: 'AM' | 'PM') => `[data-test="time-period-${period}"]`,
    timeHour: (hour: number) => `[data-test="time-hour-${hour}"]`,
    timeMin: (min: number) => `[data-test="time-min-${min}"]`,
    timeClear: '[data-test="time-clear"]',
    timeDone: '[data-test="time-done"]',
};

export default selectors;
