const selectors = {
    backdrop: '[data-test="modal-backdrop"]',
    heading: '[data-test="modal-backdrop"] h2',
    form: '[data-test="modal-form"]',
    error: '[data-test="modal-error"]',
    submit: '[data-test="modal-submit"]',
    close: '[data-test="modal-close"]',
    cancel: '[data-test="modal-cancel"]',
    question: '[data-test="confirm-dialog"]',
    /**
     * Finds the button that answers the question of the page.
     * @param which - Which of the two.
     * @returns The selector.
     */
    answer: (which: 'yes' | 'no') => `[data-test="confirm-${which}"]`,
    /**
     * Finds the button that opens the drop-down of a field.
     * @param field - Name of the field in the form.
     * @returns The selector.
     */
    select: (field: string) => `[data-test="select-${field}"]`,
    /**
     * Finds one choice of a drop-down.
     * @param field - Name of the field in the form.
     * @param value - Value of the choice.
     * @returns The selector.
     */
    option: (field: string, value: string) => `[data-test="option-${field}-${value}"]`,
    /**
     * Finds the names of the choices of a drop-down.
     * @param field - Name of the field in the form.
     * @returns The selector.
     */
    optionNames: (field: string) => `[data-test="menu-${field}"] button span`,
    /**
     * Finds what a drop-down, date or time field shows.
     * @param field - Name of the field in the form.
     * @returns The selector.
     */
    shown: (field: string) => `#value-${field}`,
    /**
     * Finds the button that opens the calendar of a date field.
     * @param field - Name of the field in the form.
     * @returns The selector.
     */
    date: (field: string) => `[data-test="date-${field}"]`,
    /**
     * Finds the calendar of a date field.
     * @param field - Name of the field in the form.
     * @returns The selector.
     */
    calendar: (field: string) => `[data-test="calendar-${field}"]`,
    /**
     * Finds the days of the open calendar.
     * @param field - Name of the field in the form.
     * @returns The selector.
     */
    anyCalendarDay: (field: string) => `[data-test="calendar-${field}"] [data-test^="cal-day-"]`,
    /**
     * Finds one day of the open calendar.
     * @param iso - Day as YYYY-MM-DD.
     * @returns The selector.
     */
    calendarDay: (iso: string) => `[data-test="cal-day-${iso}"]`,
    calPrev: '[data-test="cal-prev"]',
    calNext: '[data-test="cal-next"]',
    calClear: '[data-test="cal-clear"]',
    /**
     * Finds the button that opens the clock of a time field.
     * @param field - Name of the field in the form.
     * @returns The selector.
     */
    time: (field: string) => `[data-test="time-${field}"]`,
    /**
     * Finds the open clock of a time field.
     * @param field - Name of the field in the form.
     * @returns The selector.
     */
    timePopover: (field: string) => `[data-test="time-popover-${field}"]`,
    /**
     * Finds the AM or PM button of the open clock.
     * @param period - "AM" or "PM".
     * @returns The selector.
     */
    timePeriod: (period: 'AM' | 'PM') => `[data-test="time-period-${period}"]`,
    /**
     * Finds one hour of the open clock.
     * @param hour - Hour from 1 to 12.
     * @returns The selector.
     */
    timeHour: (hour: number) => `[data-test="time-hour-${hour}"]`,
    /**
     * Finds one minute of the open clock.
     * @param minute - Minute of the hour.
     * @returns The selector.
     */
    timeMinute: (minute: number) => `[data-test="time-min-${minute}"]`,
    timeClear: '[data-test="time-clear"]',
    timeDone: '[data-test="time-done"]',
    txAmount: '[data-test="tx-amount"]',
    txNote: '[data-test="tx-note"]',
    customCategoryName: '[data-test="custom-category-name"]',
    /**
     * Finds the field that names a new account.
     * @param field - Name of the field in the form.
     * @returns The selector.
     */
    newAccountName: (field: 'account' | 'toAccount') =>
        `[data-test="custom-${field === 'account' ? 'account' : 'to-account'}-name"]`,
    /**
     * Finds an icon offered for a new account.
     * @param field - Name of the field in the form.
     * @param icon - The icon.
     * @returns The selector.
     */
    accountIcon: (field: 'account' | 'toAccount', icon: string) =>
        `[aria-label="${field === 'account' ? 'Account' : 'To account'} icon ${icon}"]`,
    /**
     * Finds an icon offered for a new category.
     * @param icon - The icon.
     * @returns The selector.
     */
    categoryIcon: (icon: string) => `[aria-label="Category icon ${icon}"]`,
    billTitle: '[data-test="bill-title"]',
    billAmount: '[data-test="bill-amount"]',
    taskTitle: '[data-test="task-title"]',
    eventTitle: '[data-test="event-title"]',
    noteTitle: '[data-test="note-title"]',
    noteBody: '[data-test="note-body"]',
    /**
     * Finds one colour of the note form.
     * @param index - Position of the colour.
     * @returns The selector.
     */
    noteColor: (index: number) => `[data-test="note-color-${index}"]`,
    profileName: '[data-test="profile-name"]',
    /**
     * Finds one icon offered for a journal.
     * @param icon - The icon.
     * @returns The selector.
     */
    profileIcon: (icon: string) => `[data-test="profile-icon-${icon}"]`,
};

export default selectors;
