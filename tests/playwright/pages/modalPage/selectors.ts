import type { Page } from '@playwright/test';

/**
 * Builds the locators of the dialogs.
 * @param page - The page to look in.
 * @returns The locators.
 */
const selectors = (page: Page) => ({
    modal: page.locator('[data-test="modal-backdrop"]'),
    modalHeading: page.locator('[data-test="modal-backdrop"] h2'),
    modalForm: page.locator('[data-test="modal-form"]'),
    modalError: page.locator('[data-test="modal-error"]'),
    modalClose: page.locator('[data-test="modal-close"]'),
    modalCancel: page.locator('[data-test="modal-cancel"]'),
    modalSubmit: page.locator('[data-test="modal-submit"]'),
    question: page.locator('[data-test="confirm-dialog"]'), // question in front of the page
    /**
     * Finds the button that answers the question of the page.
     * @param which - Which of the two.
     * @returns The locator.
     */
    answer: (which: 'yes' | 'no') => page.locator(`[data-test="confirm-${which}"]`),
    /**
     * Finds the button that opens a drop-down.
     * @param fieldKey - Name of the field in the form.
     * @returns The locator.
     */
    selectTrigger: (fieldKey: string) => page.locator(`[data-test="select-${fieldKey}"]`),
    /**
     * Finds the open list of a drop-down.
     * @param fieldKey - Name of the field in the form.
     * @returns The locator.
     */
    selectMenu: (fieldKey: string) => page.locator(`[data-test="menu-${fieldKey}"]`),
    /**
     * Finds one choice of a drop-down by its value.
     * @param fieldKey - Name of the field in the form.
     * @param value - Value of the choice.
     * @returns The locator.
     */
    selectOption: (fieldKey: string, value: string) => page.locator(`[data-test="option-${fieldKey}-${value}"]`),
    /**
     * Finds one choice of a drop-down by its label.
     * @param fieldKey - Name of the field in the form.
     * @param label - Label of the choice.
     * @returns The locator.
     */
    selectOptionByLabel: (fieldKey: string, label: string) =>
        page.locator(`[data-test="menu-${fieldKey}"] button`).filter({ has: page.getByText(label, { exact: true }) }),
    /**
     * Finds what a drop-down, date or time field shows.
     * @param fieldKey - Name of the field in the form.
     * @returns The locator.
     */
    shown: (fieldKey: string) => page.locator(`#value-${fieldKey}`),
    /**
     * Finds the button that opens the calendar of a date field.
     * @param fieldKey - Name of the field in the form.
     * @returns The locator.
     */
    dateTrigger: (fieldKey: string) => page.locator(`[data-test="date-${fieldKey}"]`),
    /**
     * Finds the calendar of a date field.
     * @param fieldKey - Name of the field in the form.
     * @returns The locator.
     */
    calendar: (fieldKey: string) => page.locator(`[data-test="calendar-${fieldKey}"]`),
    /**
     * Finds one day of the open calendar.
     * @param iso - Day as YYYY-MM-DD.
     * @returns The locator.
     */
    calendarDay: (iso: string) => page.locator(`[data-test="cal-day-${iso}"]`),
    /**
     * Finds the days of the open calendar.
     * @param fieldKey - Name of the field in the form.
     * @returns The locator.
     */
    anyCalendarDay: (fieldKey: string) =>
        page.locator(`[data-test="calendar-${fieldKey}"] [data-test^="cal-day-"]`).first(),
    calPrev: page.locator('[data-test="cal-prev"]'),
    calNext: page.locator('[data-test="cal-next"]'),
    calToday: page.locator('[data-test="cal-today"]'),
    calClear: page.locator('[data-test="cal-clear"]'),
    calDone: page.locator('[data-test="cal-done"]'),
    /**
     * Finds the button that opens the clock of a time field.
     * @param fieldKey - Name of the field in the form.
     * @returns The locator.
     */
    timeTrigger: (fieldKey: string) => page.locator(`[data-test="time-${fieldKey}"]`),
    /**
     * Finds the open clock of a time field.
     * @param fieldKey - Name of the field in the form.
     * @returns The locator.
     */
    timePopover: (fieldKey: string) => page.locator(`[data-test="time-popover-${fieldKey}"]`),
    /**
     * Finds the AM or PM button of the open clock.
     * @param period - "AM" or "PM".
     * @returns The locator.
     */
    timePeriod: (period: 'AM' | 'PM') => page.locator(`[data-test="time-period-${period}"]`),
    /**
     * Finds one hour of the open clock.
     * @param hour12 - Hour from 1 to 12.
     * @returns The locator.
     */
    timeHour: (hour12: number) => page.locator(`[data-test="time-hour-${hour12}"]`),
    /**
     * Finds one minute of the open clock.
     * @param minute - Minute of the hour.
     * @returns The locator.
     */
    timeMinute: (minute: number) => page.locator(`[data-test="time-min-${minute}"]`),
    timeClear: page.locator('[data-test="time-clear"]'),
    timeDone: page.locator('[data-test="time-done"]'),
    // Fields
    txAmount: page.locator('[data-test="tx-amount"]'),
    txNote: page.locator('[data-test="tx-note"]'),
    customCategoryName: page.locator('[data-test="custom-category-name"]'),
    /**
     * Finds the field that names a new account.
     * @param field - Name of the field in the form.
     * @returns The locator.
     */
    newAccountName: (field: 'account' | 'toAccount') =>
        page.locator(`[data-test="custom-${field === 'account' ? 'account' : 'to-account'}-name"]`),
    /**
     * Finds an icon offered for a new account.
     * @param field - Name of the field in the form.
     * @param icon - The icon.
     * @returns The locator.
     */
    accountIcon: (field: 'account' | 'toAccount', icon: string) =>
        page.getByRole('button', {
            name: `${field === 'account' ? 'Account' : 'To account'} icon ${icon}`,
            exact: true,
        }),
    /**
     * Finds an icon offered for a new category.
     * @param icon - The icon.
     * @returns The locator.
     */
    categoryIcon: (icon: string) => page.getByRole('button', { name: `Category icon ${icon}`, exact: true }),
    billTitle: page.locator('[data-test="bill-title"]'),
    billAmount: page.locator('[data-test="bill-amount"]'),
    taskTitle: page.locator('[data-test="task-title"]'),
    eventTitle: page.locator('[data-test="event-title"]'),
    noteTitle: page.locator('[data-test="note-title"]'),
    noteBody: page.locator('[data-test="note-body"]'),
    /**
     * Finds one colour of the note form.
     * @param idx - Position of the colour.
     * @returns The locator.
     */
    noteColor: (idx: number) => page.locator(`[data-test="note-color-${idx}"]`),
    profileName: page.locator('[data-test="profile-name"]'),
    /**
     * Finds one icon offered for a journal.
     * @param icon - The icon.
     * @returns The locator.
     */
    profileIcon: (icon: string) => page.locator(`[data-test="profile-icon-${icon}"]`),
});

export default selectors;
