import {
    NEW_ACCOUNT,
    NEW_CATEGORY,
    verifyBillOptions,
    verifyEventOptions,
    verifyTaskOptions,
    verifyTransactionOptions,
    type BillExpectations,
    type BillForm,
    DISCARD_QUESTION,
    type DismissOptions,
    type EventForm,
    type NewAccount,
    type NoteForm,
    type ProfileForm,
    type SubmitOptions,
    type TaskForm,
    type TransactionForm,
} from '../../../../tests/forms';
import { optionLabel, shownDate, shownTime, timeParts, monthsBetween } from '../../../../tests/format';
import selectors from './selectors';

type AccountField = 'account' | 'toAccount';

/**
 * Page object of the shared dialog.
 */
class ModalPage {
    /**
     * Checks whether the dialog is shown, what it is called and what it refuses.
     * @param expected - What the dialog should be like.
     * @param expected.isOpen - False when no dialog should be left.
     * @param expected.heading - Name of the dialog.
     * @param expected.error - Part of the reason it gives for not saving.
     * @example modalPage.checkDialog({ heading: 'New Task', error: 'title' });
     */
    checkDialog({ isOpen = true, heading, error }: { isOpen?: boolean; heading?: string; error?: string } = {}) {
        if (!isOpen) {
            cy.get(selectors.backdrop).should('not.exist');
            return;
        }
        cy.get(selectors.backdrop).should('be.visible');
        if (heading !== undefined) cy.get(selectors.backdrop).should('have.attr', 'aria-label', heading);
        if (error !== undefined) cy.get(selectors.error).should('contain.text', error);
    }

    /**
     * Presses the button that saves, then checks what that led to.
     * @param options - How to press and what to expect.
     * @param options.times - 2 presses twice in a row, as someone in a hurry does.
     * @param options.shouldClose - False when the dialog should stay.
     * @param options.heading - Name that the dialog should have when it is pressed.
     * @param options.error - Reason for a refusal.
     * @example modalPage.submit({ heading: 'New Task', error: 'title:' });
     */
    submit({ times = 1, shouldClose = true, heading, error }: SubmitOptions = {}) {
        if (heading !== undefined) this.checkDialog({ heading });
        if (times === 2) cy.get(selectors.submit).dblclick();
        else cy.get(selectors.submit).click();

        if (error !== undefined) {
            this.checkDialog({ error });
            return;
        }
        if (shouldClose) this.checkDialog({ isOpen: false });
    }

    /**
     * Leaves the dialog without saving.
     * @param options - How to leave.
     * @param options.by - Cross, "Cancel", Escape or backdrop.
     * @param options.discard - Answer to the discard question, if one is asked.
     * @example modalPage.dismiss({ by: 'cancel', discard: true });
     */
    dismiss({ by = 'cross', discard }: DismissOptions = {}) {
        switch (by) {
            case 'device':
                cy.get(selectors.backdrop).trigger('cancel', { force: true, bubbles: false });
                break;
            case 'backdrop':
                cy.get(selectors.backdrop).click('topLeft');
                break;
            case 'cross':
                cy.get(selectors.close).click();
                break;
            case 'cancel':
                cy.get(selectors.cancel).click();
                break;
        }

        if (discard !== undefined) {
            cy.get(selectors.question).should('contain.text', DISCARD_QUESTION);
            cy.get(discard ? selectors.confirmYes : selectors.confirmNo).click();
        }
        cy.get(selectors.question).should('not.exist');
        this.checkDialog({ isOpen: discard === false });
    }

    /**
     * Fills the open transaction form and checks that it holds what was given.
     * @param config - What to set. A field that is left out stays as it is.
     * @param config.kind - Set first, since it changes other fields.
     * @param config.amount - Amount as typed; an empty string empties the field.
     * @param config.account - Name of the account that pays or receives.
     * @param config.newAccount - Makes that account in the form instead.
     * @param config.toAccount - Name of the account a transfer goes to.
     * @param config.newToAccount - Makes that account in the form instead.
     * @param config.category - Category of the list, such as "food".
     * @param config.newCategory - Makes a category in the form instead.
     * @param config.date - Day as YYYY-MM-DD, picked in the calendar.
     * @param config.note - Note; an empty string empties the field.
     * @example modalPage.configureTransaction({ kind: 'transfer', amount: '200', account: 'Bank', toAccount: 'Cash'
     *     });
     */
    configureTransaction(config: TransactionForm) {
        verifyTransactionOptions(config);
        if (config.kind !== undefined) this.chooseOption('kind', config.kind);
        if (config.amount !== undefined) this.typeInto(selectors.txAmount, config.amount);
        if (config.account !== undefined) this.chooseAccount('account', config.account);
        if (config.newAccount !== undefined) this.makeAccount('account', config.newAccount);
        if (config.toAccount !== undefined) this.chooseAccount('toAccount', config.toAccount);
        if (config.newToAccount !== undefined) this.makeAccount('toAccount', config.newToAccount);
        if (config.category !== undefined) this.chooseOption('category', config.category);
        if (config.newCategory !== undefined) {
            const { name, icon } = config.newCategory;
            this.chooseNew('category', NEW_CATEGORY);
            if (icon !== undefined) cy.get(selectors.icon('Category icon', icon)).click();
            this.typeInto(selectors.customCategoryName, name);
        }
        if (config.date !== undefined) this.chooseDate('date', config.date);
        if (config.note !== undefined) this.typeInto(selectors.txNote, config.note);
        this.checkTransactionForm(config);
    }

    /**
     * Checks what the open transaction form holds. Only what is given is checked.
     * @param expected - What the fields should hold.
     * @param expected.kind - Chosen type.
     * @param expected.amount - Text of the amount field.
     * @param expected.account - Name of the chosen account.
     * @param expected.newAccount - Name and icon of the account being made.
     * @param expected.toAccount - Name of the account a transfer goes to.
     * @param expected.newToAccount - Account being made as the destination.
     * @param expected.category - Chosen category.
     * @param expected.newCategory - Name and icon of the category being made.
     * @param expected.date - Chosen day as YYYY-MM-DD.
     * @param expected.note - Text of the note.
     * @example modalPage.checkTransactionForm({ kind: 'expense', amount: '125', note: '' });
     */
    checkTransactionForm(expected: TransactionForm) {
        if (expected.kind !== undefined) this.checkShown('kind', optionLabel(expected.kind));
        if (expected.amount !== undefined) cy.get(selectors.txAmount).should('have.value', expected.amount);
        if (expected.account !== undefined) this.checkShown('account', expected.account);
        if (expected.newAccount !== undefined) this.checkNewAccount('account', expected.newAccount);
        if (expected.toAccount !== undefined) this.checkShown('toAccount', expected.toAccount);
        if (expected.newToAccount !== undefined) this.checkNewAccount('toAccount', expected.newToAccount);
        if (expected.category !== undefined) this.checkShown('category', optionLabel(expected.category));
        if (expected.newCategory !== undefined) {
            this.checkShown('category', NEW_CATEGORY.label);
            cy.get(selectors.customCategoryName).should('have.value', expected.newCategory.name);
            if (expected.newCategory.icon !== undefined)
                this.checkPressed(selectors.icon('Category icon', expected.newCategory.icon));
        }
        if (expected.date !== undefined) this.checkShown('date', shownDate(expected.date));
        if (expected.note !== undefined) cy.get(selectors.txNote).should('have.value', expected.note);
    }

    /**
     * Fills the open recurring payment form and checks that it holds what was given.
     * @param config - What to set. A field that is left out stays as it is.
     * @param config.kind - Set first, since it changes the categories.
     * @param config.title - Name of the payment.
     * @param config.amount - Amount as typed.
     * @param config.every - Weekly, monthly or yearly.
     * @param config.category - Category of the list.
     * @param config.newCategory - Makes a category in the form instead.
     * @param config.account - Name of the account, offered when there are several.
     * @param config.due - First day as YYYY-MM-DD.
     * @param config.end - Last day as YYYY-MM-DD; an empty string takes it away.
     * @example modalPage.configureBill({ title: 'Hosting', amount: '299', every: 'yearly', due: '2026-01-20' });
     */
    configureBill(config: BillForm) {
        verifyBillOptions(config);
        if (config.kind !== undefined) this.choose('billKind', config.kind, optionLabel(config.kind));
        if (config.title !== undefined) this.typeInto(selectors.billTitle, config.title);
        if (config.amount !== undefined) this.typeInto(selectors.billAmount, config.amount);
        if (config.every !== undefined) this.chooseOption('every', config.every);
        if (config.category !== undefined) this.chooseOption('category', config.category);
        if (config.newCategory !== undefined) {
            this.chooseNew('category', NEW_CATEGORY);
            this.typeInto(selectors.customCategoryName, config.newCategory.name);
        }
        if (config.account !== undefined) this.chooseAccount('billAccount', config.account);
        if (config.due !== undefined) this.chooseDate('due', config.due);
        if (config.end !== undefined) this.chooseDate('end', config.end);
        this.checkBillForm(config);
    }

    /**
     * Checks what the recurring payment form holds.
     * @param expected - What the fields should hold.
     * @param expected.kind - Chosen type.
     * @param expected.title - Name of the payment.
     * @param expected.amount - Text of the amount field.
     * @param expected.every - Chosen frequency.
     * @param expected.category - Chosen category.
     * @param expected.newCategory - Name of the category being made.
     * @param expected.account - Name of the chosen account.
     * @param expected.due - First day.
     * @param expected.end - Last day, or an empty string for none.
     * @param expected.hasAccountPicker - Whether an account can be chosen.
     * @example modalPage.checkBillForm({ category: 'salary', hasAccountPicker: false });
     */
    checkBillForm(expected: BillExpectations) {
        if (expected.kind !== undefined) this.checkShown('billKind', optionLabel(expected.kind));
        if (expected.title !== undefined) cy.get(selectors.billTitle).should('have.value', expected.title);
        if (expected.amount !== undefined) cy.get(selectors.billAmount).should('have.value', expected.amount);
        if (expected.every !== undefined) this.checkShown('every', optionLabel(expected.every));
        if (expected.category !== undefined) this.checkShown('category', optionLabel(expected.category));
        if (expected.newCategory !== undefined) {
            this.checkShown('category', NEW_CATEGORY.label);
            cy.get(selectors.customCategoryName).should('have.value', expected.newCategory.name);
        }
        if (expected.account !== undefined) this.checkShown('billAccount', expected.account);
        if (expected.due !== undefined) this.checkShown('due', shownDate(expected.due));
        if (expected.end !== undefined) this.checkShown('end', shownDate(expected.end));
        if (expected.hasAccountPicker !== undefined)
            cy.get(selectors.select('billAccount')).should(expected.hasAccountPicker ? 'be.visible' : 'not.exist');
    }

    /**
     * Fills the open task form and checks that it holds what was given.
     * @param config - What to set. A field that is left out stays as it is.
     * @param config.title - Text of the task.
     * @param config.priority - High, normal or low.
     * @param config.due - Day as YYYY-MM-DD; an empty string takes it away.
     * @example modalPage.configureTask({ title: 'Call dentist', priority: 'high', due: '' });
     */
    configureTask(config: TaskForm) {
        verifyTaskOptions(config);
        if (config.title !== undefined) this.typeInto(selectors.taskTitle, config.title);
        if (config.priority !== undefined) this.chooseOption('priority', config.priority);
        if (config.due !== undefined) this.chooseDate('taskDue', config.due);
        this.checkTaskForm(config);
    }

    /**
     * Checks what the open task form holds. Only what is given is checked.
     * @param expected - What the fields should hold.
     * @param expected.title - Text of the task.
     * @param expected.priority - Chosen priority.
     * @param expected.due - Chosen day, or an empty string for none.
     * @example modalPage.checkTaskForm({ priority: 'normal', due: '2026-01-15' });
     */
    checkTaskForm({ title, priority, due }: TaskForm) {
        if (title !== undefined) cy.get(selectors.taskTitle).should('have.value', title);
        if (priority !== undefined) this.checkShown('priority', optionLabel(priority));
        if (due !== undefined) this.checkShown('taskDue', shownDate(due));
    }

    /**
     * Fills the open event form and checks that it holds what was given.
     * @param config - What to set. A field that is left out stays as it is.
     * @param config.title - Name of the event.
     * @param config.date - First day as YYYY-MM-DD.
     * @param config.time - HH:MM, or empty for all day.
     * @param config.repeat - How often it comes back.
     * @param config.until - Last day of a repeat, or empty for none.
     * @example modalPage.configureEvent({ title: 'Swimming', time: '12:30', repeat: 'weekly' });
     */
    configureEvent(config: EventForm) {
        verifyEventOptions(config);
        if (config.title !== undefined) this.typeInto(selectors.eventTitle, config.title);
        if (config.date !== undefined) this.chooseDate('evDate', config.date);
        if (config.time !== undefined) this.chooseTime('evTime', config.time);
        if (config.repeat !== undefined) this.chooseOption('repeat', config.repeat);
        if (config.until !== undefined) this.chooseDate('evEnd', config.until);
        this.checkEventForm(config);
    }

    /**
     * Checks what the open event form holds. Only what is given is checked.
     * @param expected - What the fields should hold.
     * @param expected.title - Name of the event.
     * @param expected.date - First day.
     * @param expected.time - Time as HH:MM, or an empty string for the whole day.
     * @param expected.repeat - Chosen repetition.
     * @param expected.until - Last day, or an empty string for none.
     * @example modalPage.checkEventForm({ time: '00:05', repeat: 'none' });
     */
    checkEventForm({ title, date, time, repeat, until }: EventForm) {
        if (title !== undefined) cy.get(selectors.eventTitle).should('have.value', title);
        if (date !== undefined) this.checkShown('evDate', shownDate(date));
        if (time !== undefined) this.checkShown('evTime', shownTime(time));
        if (repeat !== undefined) this.checkShown('repeat', optionLabel(repeat));
        if (until !== undefined) this.checkShown('evEnd', shownDate(until));
    }

    /**
     * Fills the open sticky note form and checks that it holds what was given.
     * @param config - What to set. A field that is left out stays as it is.
     * @param config.title - Heading of the note.
     * @param config.body - Text of the note; "\n" starts a new line.
     * @param config.color - Position of the colour, from 0.
     * @example modalPage.configureNote({ title: 'Book list', body: 'Borrow two.\nReturn in May.', color: 2 });
     */
    configureNote(config: NoteForm) {
        if (config.title !== undefined) this.typeInto(selectors.noteTitle, config.title);
        if (config.body !== undefined) this.typeInto(selectors.noteBody, config.body);
        if (config.color !== undefined) cy.get(selectors.noteColor(config.color)).click();
        this.checkNoteForm(config);
    }

    /**
     * Checks what the open sticky note form holds. Only what is given is checked.
     * @param expected - What the fields should hold.
     * @param expected.title - Heading of the note.
     * @param expected.body - Text of the note.
     * @param expected.color - Position of the chosen colour.
     * @example modalPage.checkNoteForm({ title: 'Keep me', body: 'Written by hand' });
     */
    checkNoteForm({ title, body, color }: NoteForm) {
        if (title !== undefined) cy.get(selectors.noteTitle).should('have.value', title);
        if (body !== undefined) cy.get(selectors.noteBody).should('have.value', body);
        if (color !== undefined) this.checkPressed(selectors.noteColor(color));
    }

    /**
     * Fills the open journal profile form and checks that it holds what was given.
     * @param config - What to set. A field that is left out stays as it is.
     * @param config.name - Name of the journal.
     * @param config.icon - One of the offered emoji.
     * @example modalPage.configureProfile({ name: 'Business', icon: '💼' });
     */
    configureProfile(config: ProfileForm) {
        if (config.icon !== undefined) cy.get(selectors.profileIcon(config.icon)).click();
        if (config.name !== undefined) this.typeInto(selectors.profileName, config.name);
        this.checkProfileForm(config);
    }

    /**
     * Checks what the open journal profile form holds. Only what is given is checked.
     * @param expected - What the fields should hold.
     * @param expected.name - Name of the journal.
     * @param expected.icon - Chosen emoji.
     * @example modalPage.checkProfileForm({ name: 'Business', icon: '💼' });
     */
    checkProfileForm({ name, icon }: ProfileForm) {
        if (name !== undefined) cy.get(selectors.profileName).should('have.value', name);
        if (icon !== undefined) this.checkPressed(selectors.profileIcon(icon));
    }

    /**
     * Opens or closes a drop-down.
     * @param field - Name of the field.
     * @param state - What it should be like afterwards.
     * @param state.isOpen - Whether its list should be shown.
     * @param state.choice - Text that it should show as chosen.
     * @example modalPage.configurePicker('toAccount', { isOpen: false, choice: 'Wallet' });
     */
    configurePicker(field: string, { isOpen, choice }: { isOpen: boolean; choice?: string }) {
        if (isOpen) cy.get(selectors.select(field)).click();
        else cy.get(selectors.backdrop).find('h2').click();
        this.checkPicker(field, { isOpen, choice });
    }

    /**
     * Checks a drop-down: whether its list is open and what it shows as chosen.
     * @param field - Name of the field.
     * @param expected - What the drop-down should be like.
     * @param expected.isOpen - Whether its list is shown.
     * @param expected.choice - Text of the chosen entry.
     * @example modalPage.checkPicker('priority', { isOpen: false, choice: 'High' });
     */
    checkPicker(field: string, { isOpen, choice }: { isOpen?: boolean; choice?: string }) {
        if (isOpen !== undefined) cy.get(selectors.menu(field)).should(isOpen ? 'be.visible' : 'not.exist');
        if (choice !== undefined) this.checkShown(field, choice);
    }

    /**
     * Opens a calendar with the button of its date field.
     * @param field - Name of the date field.
     */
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

    /**
     * Closes the open calendar with its "Done" button.
     * @param field - Name of the date field.
     */
    closeCalendarDone(field: string) {
        cy.get(selectors.calDone).click();
        cy.get(selectors.calendar(field)).should('not.exist');
    }

    /**
     * Picks a day in a calendar, or empties the field.
     * @param field - Name of the date field.
     * @param iso - Day as YYYY-MM-DD, or an empty string to press "Clear".
     * @example modalPage.chooseDate('agendaFrom', '2026-03-10');
     */
    chooseDate(field: string, iso: string) {
        this.openCalendar(field);
        if (iso === '') {
            cy.get(selectors.calClear).click();
        } else {
            cy.get(selectors.calendar(field))
                .find(selectors.anyCalDay)
                .first()
                .invoke('attr', 'data-test')
                .then((first) => {
                    const steps = monthsBetween(String(first).replace('cal-day-', ''), iso);
                    for (let step = 0; step < Math.abs(steps); step += 1) {
                        cy.get(steps > 0 ? selectors.calNext : selectors.calPrev).click();
                    }
                });
            cy.get(selectors.calDay(iso)).click();
        }
        cy.get(selectors.calendar(field)).should('not.exist');
    }

    /**
     * Picks today with the "Today" button of a calendar.
     * @param field - Name of the date field.
     */
    pickCalendarToday(field: string) {
        this.openCalendar(field);
        cy.get(selectors.calToday).click();
        cy.get(selectors.calendar(field)).should('not.exist');
    }

    /**
     * Sets a time field in its popover.
     * @param field - Name of the time field.
     * @param time - Time as HH:MM, or an empty string for the whole day.
     */
    private chooseTime(field: string, time: string) {
        cy.get(selectors.timeBtn(field)).click();
        cy.get(selectors.timePopover(field)).should('be.visible');
        if (time === '') {
            cy.get(selectors.timeClear).click();
        } else {
            const { period, hour, minute } = timeParts(time);
            cy.get(selectors.timePeriod(period)).click();
            cy.get(selectors.timeHour(hour)).click();
            cy.get(selectors.timeMin(minute)).click();
            cy.get(selectors.timeDone).click();
        }
        cy.get(selectors.timePopover(field)).should('not.exist');
    }

    /**
     * Picks a choice in a drop-down and waits until the drop-down shows it.
     * @param field - Name of the field.
     * @param value - Value of the choice.
     * @param label - Text the drop-down then shows.
     */
    private choose(field: string, value: string, label: string) {
        cy.get(selectors.select(field)).click();
        cy.get(selectors.option(field, value)).click();
        this.checkShown(field, label);
    }

    /**
     * Chooses to make a new account or category, unless already chosen.
     * @param field - Name of the field.
     * @param option - The entry of the list that makes a new one.
     * @param option.value - Its value.
     * @param option.label - Its text.
     */
    private chooseNew(field: string, { value, label }: { value: string; label: string }) {
        cy.get(selectors.shown(field))
            .invoke('text')
            .then((shown) => {
                if (shown !== label) this.choose(field, value, label);
            });
    }

    /**
     * Picks one of the fixed choices, which are shown with a capital first letter.
     * @param field - Name of the field.
     * @param value - Value of the choice.
     */
    private chooseOption(field: string, value: string) {
        this.choose(field, value, optionLabel(value));
    }

    /**
     * Picks an account by its name, since its id is only known to the server.
     * @param field - Name of the field.
     * @param name - Name of the account.
     */
    private chooseAccount(field: AccountField | 'billAccount', name: string) {
        cy.get(selectors.select(field)).click();
        cy.get(selectors.menu(field))
            .contains('button span', new RegExp(`^${Cypress._.escapeRegExp(name)}$`))
            .click();
        this.checkShown(field, name);
    }

    /**
     * Makes a named account in the transaction form.
     * @param field - Which side of the transaction it is for.
     * @param account - The new account.
     * @param account.name - Its name.
     * @param account.icon - One of the offered emoji.
     */
    private makeAccount(field: AccountField, { name, icon }: NewAccount) {
        this.chooseNew(field, NEW_ACCOUNT);
        if (icon !== undefined) cy.get(selectors.accountIcon(field, icon)).click();
        this.typeInto(selectors.newAccountName(field), name);
    }

    /**
     * Checks the account that the form is about to make.
     * @param field - Which side of the transaction it is for.
     * @param account - The new account.
     * @param account.name - Its name.
     * @param account.icon - Its emoji, when it should be checked.
     */
    private checkNewAccount(field: AccountField, { name, icon }: NewAccount) {
        this.checkShown(field, NEW_ACCOUNT.label);
        cy.get(selectors.newAccountName(field)).should('have.value', name);
        if (icon !== undefined) this.checkPressed(selectors.accountIcon(field, icon));
    }

    /**
     * Checks what a drop-down, date or time field shows.
     * @param field - Name of the field.
     * @param text - Expected text.
     */
    private checkShown(field: string, text: string) {
        cy.get(selectors.shown(field)).should('have.text', text);
    }

    /**
     * Checks that a button of a set is the chosen one.
     * @param selector - The button.
     */
    private checkPressed(selector: string) {
        cy.get(selector).should('have.attr', 'aria-pressed', 'true');
    }

    /**
     * Types over what a text field holds.
     * @param selector - The field.
     * @param value - What to type; an empty string only empties the field.
     */
    private typeInto(selector: string, value: string) {
        cy.get(selector).clear();
        if (value) cy.get(selector).type(value);
    }
}

export default new ModalPage();
