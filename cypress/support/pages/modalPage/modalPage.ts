import selectors from './selectors';

/** Shared BookModal dialog page object for transactions, bills, tasks, events, notes, and profiles. */
class ModalPage {
    /**
     * Verifies that the modal dialog is visible with an optional heading label.
     * @param heading - Optional expected aria-label heading.
     */
    verifyOpen(heading?: string) {
        if (heading) {
            cy.get(selectors.backdrop).should('be.visible').and('have.attr', 'aria-label', heading);
        } else {
            cy.get(selectors.backdrop).should('be.visible');
        }
    }

    verifyClosed() {
        cy.get(selectors.backdrop).should('not.exist');
    }

    verifyError(message: string) {
        cy.get(selectors.error).should('contain.text', message);
    }

    close() {
        cy.get(selectors.close).click();
    }

    cancel() {
        cy.get(selectors.cancel).click();
    }

    /** Closes the dialog the way a device does, such as the back button of a phone. */
    cancelByDevice() {
        cy.get(selectors.backdrop).trigger('cancel', { force: true, bubbles: false });
    }

    clickBackdrop() {
        cy.get(selectors.backdrop).click('topLeft');
    }

    clickPanelHeading() {
        cy.get(selectors.backdrop).find('h2').click();
    }

    submit() {
        cy.get(selectors.submit).click();
    }

    submitTwice() {
        cy.get(selectors.submit).dblclick();
    }

    chooseOption(field: string, value: string) {
        cy.get(selectors.select(field)).click();
        cy.get(selectors.option(field, value)).click();
    }

    toggleMenu(field: string) {
        cy.get(selectors.select(field)).click();
    }

    openCalendar(field: string) {
        cy.get(selectors.dateBtn(field)).click();
        cy.get(selectors.calendar(field)).should('be.visible');
    }

    /**
     * Closes a calendar with the button that opened it.
     * @param field - Name of the date field.
     */
    closeCalendar(field: string) {
        cy.get(selectors.dateBtn(field)).click();
        cy.get(selectors.calendar(field)).should('not.exist');
    }

    shiftCalendarPrev() {
        cy.get(selectors.calPrev).click();
    }

    shiftCalendarNext() {
        cy.get(selectors.calNext).click();
    }

    pickCalendarDay(field: string, iso: string) {
        this.openCalendar(field);
        cy.get(selectors.calDay(iso)).click();
    }

    pickCalendarDayDirect(iso: string) {
        cy.get(selectors.calDay(iso)).click();
    }

    pickCalendarToday(field: string) {
        this.openCalendar(field);
        cy.get(selectors.calToday).click();
    }

    clearCalendarDate(field: string) {
        this.openCalendar(field);
        cy.get(selectors.calClear).click();
    }

    closeCalendarDone() {
        cy.get(selectors.calDone).click();
    }

    openTime(field: string) {
        cy.get(selectors.timeBtn(field)).click();
        cy.get(selectors.timePopover(field)).should('be.visible');
    }

    /**
     * Selects a 12-hour time inside a BookTimeField popover and closes it.
     * @param field - Field key.
     * @param period - AM or PM.
     * @param hour12 - Hour from 1 to 12.
     * @param minute - Minute in 5-minute steps.
     */
    pickTime(field: string, period: 'AM' | 'PM', hour12: number, minute: number) {
        this.openTime(field);
        cy.get(selectors.timePeriod(period)).click();
        cy.get(selectors.timeHour(hour12)).click();
        cy.get(selectors.timeMin(minute)).click();
        cy.get(selectors.timeDone).click();
    }

    clearTime(field: string) {
        this.openTime(field);
        cy.get(selectors.timeClear).click();
    }

    /**
     * Fills the Transaction modal form fields provided.
     * @param fields - Optional transaction form inputs.
     */
    fillTransaction(fields: {
        kind?: 'expense' | 'income' | 'transfer';
        amount?: string;
        account?: string;
        toAccount?: string;
        category?: string;
        note?: string;
        date?: string;
        customAccountName?: string;
        customAccountIcon?: string;
        customToAccountName?: string;
        customToAccountIcon?: string;
        customCategoryName?: string;
        customCategoryIcon?: string;
    }) {
        if (fields.kind) this.chooseOption('kind', fields.kind);
        if (fields.amount !== undefined) {
            cy.get(selectors.txAmount).clear();
            if (fields.amount) cy.get(selectors.txAmount).type(fields.amount);
        }
        if (fields.account) this.chooseOption('account', fields.account);
        if (fields.customAccountIcon) cy.get(`button[aria-label="Account icon ${fields.customAccountIcon}"]`).click();
        if (fields.customAccountName !== undefined) {
            cy.get(selectors.customAccountName).clear();
            if (fields.customAccountName) cy.get(selectors.customAccountName).type(fields.customAccountName);
        }
        if (fields.toAccount) this.chooseOption('toAccount', fields.toAccount);
        if (fields.customToAccountIcon) {
            cy.get(`button[aria-label="To account icon ${fields.customToAccountIcon}"]`).click();
        }
        if (fields.customToAccountName !== undefined) {
            cy.get(selectors.customToAccountName).clear();
            if (fields.customToAccountName) cy.get(selectors.customToAccountName).type(fields.customToAccountName);
        }
        if (fields.category) this.chooseOption('category', fields.category);
        if (fields.customCategoryIcon) {
            cy.get(`button[aria-label="Category icon ${fields.customCategoryIcon}"]`).click();
        }
        if (fields.customCategoryName !== undefined) {
            cy.get(selectors.customCategoryName).clear();
            if (fields.customCategoryName) cy.get(selectors.customCategoryName).type(fields.customCategoryName);
        }
        if (fields.date) this.pickCalendarDay('date', fields.date);
        if (fields.note !== undefined) {
            cy.get(selectors.txNote).clear();
            if (fields.note) cy.get(selectors.txNote).type(fields.note);
        }
    }

    /**
     * Fills the Recurring Bill modal form fields provided.
     * @param fields - Optional recurring bill form inputs.
     */
    fillBill(fields: {
        title?: string;
        amount?: string;
        every?: 'weekly' | 'monthly' | 'yearly';
        category?: string;
        accountId?: string;
        due?: string;
        end?: string;
        kind?: 'expense' | 'income';
        customCategoryName?: string;
    }) {
        if (fields.kind) this.chooseOption('billKind', fields.kind);
        if (fields.title !== undefined) {
            cy.get(selectors.billTitle).clear();
            if (fields.title) cy.get(selectors.billTitle).type(fields.title);
        }
        if (fields.amount !== undefined) {
            cy.get(selectors.billAmount).clear();
            if (fields.amount) cy.get(selectors.billAmount).type(fields.amount);
        }
        if (fields.every) this.chooseOption('every', fields.every);
        if (fields.category) this.chooseOption('category', fields.category);
        if (fields.customCategoryName !== undefined) {
            cy.get(selectors.customCategoryName).clear();
            if (fields.customCategoryName) cy.get(selectors.customCategoryName).type(fields.customCategoryName);
        }
        if (fields.accountId) this.chooseOption('billAccount', fields.accountId);
        if (fields.due) this.pickCalendarDay('due', fields.due);
        if (fields.end) this.pickCalendarDay('end', fields.end);
    }

    /**
     * Fills the Task modal form fields provided.
     * @param fields - Optional task inputs.
     */
    fillTask(fields: { title?: string; priority?: 'high' | 'normal' | 'low'; due?: string }) {
        if (fields.title !== undefined) {
            cy.get(selectors.taskTitle).clear();
            if (fields.title) cy.get(selectors.taskTitle).type(fields.title);
        }
        if (fields.priority) this.chooseOption('priority', fields.priority);
        if (fields.due) this.pickCalendarDay('taskDue', fields.due);
    }

    /**
     * Fills the Event modal form fields provided.
     * @param fields - Optional event inputs.
     */
    fillEvent(fields: {
        title?: string;
        date?: string;
        repeat?: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
        until?: string;
    }) {
        if (fields.title !== undefined) {
            cy.get(selectors.eventTitle).clear();
            if (fields.title) cy.get(selectors.eventTitle).type(fields.title);
        }
        if (fields.date) this.pickCalendarDay('evDate', fields.date);
        if (fields.repeat) this.chooseOption('repeat', fields.repeat);
        if (fields.until) this.pickCalendarDay('evEnd', fields.until);
    }

    /**
     * Fills the Sticky Note modal form fields provided.
     * @param fields - Optional note inputs.
     */
    fillNote(fields: { title?: string; body?: string; colorIdx?: number }) {
        if (fields.title !== undefined) {
            cy.get(selectors.noteTitle).clear();
            if (fields.title) cy.get(selectors.noteTitle).type(fields.title);
        }
        if (fields.body !== undefined) {
            cy.get(selectors.noteBody).clear();
            if (fields.body) cy.get(selectors.noteBody).type(fields.body);
        }
        if (fields.colorIdx !== undefined) cy.get(selectors.noteColor(fields.colorIdx)).click();
    }

    /**
     * Fills the New Profile modal form fields.
     * @param name - Profile display name.
     * @param icon - Optional emoji icon.
     */
    fillProfile(name: string, icon?: string) {
        if (icon) cy.get(selectors.profileIcon(icon)).click();
        cy.get(selectors.profileName).clear();
        if (name) cy.get(selectors.profileName).type(name);
    }

    /**
     * Checks what the note form holds.
     * @param note - Expected title and text.
     */
    verifyNote({ title, body }: { title: string; body: string }) {
        cy.get(selectors.noteTitle).should('have.value', title);
        cy.get(selectors.noteBody).should('have.value', body);
    }

    verifyBillAccountSelector(exists: boolean) {
        cy.get(selectors.select('billAccount')).should(exists ? 'exist' : 'not.exist');
    }

    verifyMenu(field: string, isOpen: boolean) {
        cy.get(selectors.menu(field)).should(isOpen ? 'be.visible' : 'not.exist');
    }

    verifyChoice(field: string, text: string) {
        cy.get(selectors.select(field)).should('contain.text', text);
    }

    verifyTaskDueLabel(text: string) {
        cy.get(selectors.dateBtn('taskDue')).should('contain.text', text);
    }

    verifyEventTimeLabel(text: string) {
        cy.get(selectors.timeBtn('evTime')).should('contain.text', text);
    }
}

export default new ModalPage();
