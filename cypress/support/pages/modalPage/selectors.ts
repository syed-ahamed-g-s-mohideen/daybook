const selectors = {
    backdrop: '[data-test="modal-backdrop"]',
    form: '[data-test="modal-form"]',
    close: '[data-test="modal-close"]',
    cancel: '[data-test="modal-cancel"]',
    submit: '[data-test="modal-submit"]',
    error: '[data-test="modal-error"]',
    question: '[data-test="confirm-dialog"]',
    confirmYes: '[data-test="confirm-yes"]',
    confirmNo: '[data-test="confirm-no"]',
    /**
     * Finds the button that opens the drop-down of a field.
     * @param field - Name of the field in the form.
     * @returns The selector.
     */
    select: (field: string) => `[data-test="select-${field}"]`,
    /**
     * Finds the open list of a drop-down.
     * @param field - Name of the field in the form.
     * @returns The selector.
     */
    menu: (field: string) => `[data-test="menu-${field}"]`,
    /**
     * Finds one choice of a drop-down.
     * @param field - Name of the field in the form.
     * @param value - Value of the choice.
     * @returns The selector.
     */
    option: (field: string, value: string) => `[data-test="option-${field}-${value}"]`,
    /**
     * Finds the button that opens the calendar of a date field.
     * @param field - Name of the field in the form.
     * @returns The selector.
     */
    dateBtn: (field: string) => `[data-test="date-${field}"]`,
    /**
     * Finds the calendar of a date field.
     * @param field - Name of the field in the form.
     * @returns The selector.
     */
    calendar: (field: string) => `[data-test="calendar-${field}"]`,
    calPrev: '[data-test="cal-prev"]',
    calNext: '[data-test="cal-next"]',
    /**
     * Finds one day of the open calendar.
     * @param iso - Day as YYYY-MM-DD.
     * @returns The selector.
     */
    calDay: (iso: string) => `[data-test="cal-day-${iso}"]`,
    anyCalDay: '[data-test^="cal-day-"]',
    calToday: '[data-test="cal-today"]',
    calClear: '[data-test="cal-clear"]',
    calDone: '[data-test="cal-done"]',
    /**
     * Finds the button that opens the clock of a time field.
     * @param field - Name of the field in the form.
     * @returns The selector.
     */
    timeBtn: (field: string) => `[data-test="time-${field}"]`,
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
     * @param min - Minute of the hour.
     * @returns The selector.
     */
    timeMin: (min: number) => `[data-test="time-min-${min}"]`,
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
        field === 'account' ? '[data-test="custom-account-name"]' : '[data-test="custom-to-account-name"]',
    /**
     * Finds an icon offered for a new account.
     * @param field - Name of the field in the form.
     * @param icon - The icon.
     * @returns The selector.
     */
    accountIcon: (field: 'account' | 'toAccount', icon: string) =>
        `button[aria-label="${field === 'account' ? 'Account' : 'To account'} icon ${icon}"]`,
    /**
     * Finds an icon offered in the form.
     * @param group - What the icon is for.
     * @param icon - The icon.
     * @returns The selector.
     */
    icon: (group: string, icon: string) => `button[aria-label="${group} ${icon}"]`,
    /**
     * Finds what a drop-down, date or time field shows.
     * @param field - Name of the field in the form.
     * @returns The selector.
     */
    shown: (field: string) => `#value-${field}`,
    billTitle: '[data-test="bill-title"]',
    billAmount: '[data-test="bill-amount"]',
    taskTitle: '[data-test="task-title"]',
    eventTitle: '[data-test="event-title"]',
    noteTitle: '[data-test="note-title"]',
    noteBody: '[data-test="note-body"]',
    /**
     * Finds one colour of the note form.
     * @param idx - Position of the colour.
     * @returns The selector.
     */
    noteColor: (idx: number) => `[data-test="note-color-${idx}"]`,
    profileName: '[data-test="profile-name"]',
    /**
     * Finds one icon offered for a journal.
     * @param icon - The icon.
     * @returns The selector.
     */
    profileIcon: (icon: string) => `[data-test="profile-icon-${icon}"]`,
};

export default selectors;
