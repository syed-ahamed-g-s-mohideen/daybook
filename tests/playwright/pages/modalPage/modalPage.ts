import { expect, type Locator, type Page } from '@playwright/test';
import {
    DISCARD_QUESTION,
    NEW_ACCOUNT,
    NEW_CATEGORY,
    verifyBillOptions,
    verifyEventOptions,
    verifyTaskOptions,
    verifyTransactionOptions,
    type BillExpectations,
    type BillForm,
    type DismissOptions,
    type EventForm,
    type NewAccount,
    type NoteForm,
    type ProfileForm,
    type SubmitOptions,
    type TaskForm,
    type TransactionForm,
} from '../../../forms';
import { monthsBetween, optionLabel, shownDate, shownTime, timeParts } from '../../../format';
import selectors from './selectors';

type AccountField = 'account' | 'toAccount';

/**
 * Page object of the shared dialog.
 */
export class ModalPage {
    readonly selectors: ReturnType<typeof selectors>;

    /**
     * Binds the dialogs to a browser page.
     * @param page - Page that shows the dialog.
     */
    constructor(private readonly page: Page) {
        this.selectors = selectors(page);
    }

    /**
     * Checks whether the dialog is shown, what it is called and what it refuses.
     * @param expected - What the dialog should be like.
     * @param expected.isOpen - False when no dialog should be left.
     * @param expected.heading - Name of the dialog.
     * @param expected.error - Part of the reason it gives for not saving.
     * @example await modalPage.checkDialog({ heading: 'New Task', error: 'title:' });
     */
    async checkDialog({ isOpen = true, heading, error }: { isOpen?: boolean; heading?: string; error?: string } = {}) {
        if (!isOpen) {
            await expect(this.selectors.modal).toBeHidden();
            return;
        }
        await expect(this.selectors.modal).toBeVisible();
        if (heading !== undefined) await expect(this.selectors.modalHeading).toHaveText(heading);
        if (error !== undefined) await expect(this.selectors.modalError).toContainText(error);
    }

    /**
     * Presses the button that saves, then checks what that led to.
     * @param options - How to press and what to expect.
     * @param options.times - 2 presses twice in a row, as someone in a hurry does.
     * @param options.shouldClose - False when the dialog should stay.
     * @param options.heading - Name that the dialog should have when it is pressed.
     * @param options.error - Reason for a refusal.
     * @example await modalPage.submit({ heading: 'New Task', error: 'title:' });
     */
    async submit({ times = 1, shouldClose = true, heading, error }: SubmitOptions = {}) {
        if (heading !== undefined) await this.checkDialog({ heading });
        if (times === 2) await this.selectors.modalSubmit.dblclick();
        else await this.selectors.modalSubmit.click();

        if (error !== undefined) {
            await this.checkDialog({ error });
            return;
        }
        if (shouldClose) await this.checkDialog({ isOpen: false });
    }

    /**
     * Leaves the dialog without saving.
     * @param options - How to leave.
     * @param options.by - Cross, "Cancel", Escape or backdrop.
     * @param options.discard - Answer to the discard question, if one is asked.
     * @example await modalPage.dismiss({ by: 'cancel', discard: true });
     */
    async dismiss({ by = 'cross', discard }: DismissOptions = {}) {
        switch (by) {
            case 'device':
                await this.page.keyboard.press('Escape');
                break;
            case 'backdrop':
                await this.selectors.modal.click({ position: { x: 5, y: 5 } });
                break;
            case 'cross':
                await this.selectors.modalClose.click();
                break;
            case 'cancel':
                await this.selectors.modalCancel.click();
                break;
        }

        if (discard !== undefined) {
            await expect(this.selectors.question).toContainText(DISCARD_QUESTION);
            await this.selectors.answer(discard ? 'yes' : 'no').click();
        }
        await expect(this.selectors.question).toBeHidden();
        await this.checkDialog({ isOpen: discard === false });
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
     * @example await modalPage.configureTransaction({ kind: 'transfer', amount: '200', toAccount: 'Cash' });
     */
    async configureTransaction(config: TransactionForm) {
        verifyTransactionOptions(config);
        if (config.kind !== undefined) await this.chooseOption('kind', config.kind);
        if (config.amount !== undefined) await this.selectors.txAmount.fill(config.amount);
        if (config.account !== undefined) await this.chooseAccount('account', config.account);
        if (config.newAccount !== undefined) await this.makeAccount('account', config.newAccount);
        if (config.toAccount !== undefined) await this.chooseAccount('toAccount', config.toAccount);
        if (config.newToAccount !== undefined) await this.makeAccount('toAccount', config.newToAccount);
        if (config.category !== undefined) await this.chooseOption('category', config.category);
        if (config.newCategory !== undefined) {
            const { name, icon } = config.newCategory;
            await this.chooseNew('category', NEW_CATEGORY);
            if (icon !== undefined) await this.selectors.categoryIcon(icon).click();
            await this.selectors.customCategoryName.fill(name);
        }
        if (config.date !== undefined) await this.chooseDate('date', config.date);
        if (config.note !== undefined) await this.selectors.txNote.fill(config.note);
        await this.checkTransactionForm(config);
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
     * @example await modalPage.checkTransactionForm({ kind: 'expense', amount: '125', note: '' });
     */
    async checkTransactionForm(expected: TransactionForm) {
        if (expected.kind !== undefined) await this.checkShown('kind', optionLabel(expected.kind));
        if (expected.amount !== undefined) await expect(this.selectors.txAmount).toHaveValue(expected.amount);
        if (expected.account !== undefined) await this.checkShown('account', expected.account);
        if (expected.newAccount !== undefined) await this.checkNewAccount('account', expected.newAccount);
        if (expected.toAccount !== undefined) await this.checkShown('toAccount', expected.toAccount);
        if (expected.newToAccount !== undefined) await this.checkNewAccount('toAccount', expected.newToAccount);
        if (expected.category !== undefined) await this.checkShown('category', optionLabel(expected.category));
        if (expected.newCategory !== undefined) {
            await this.checkShown('category', NEW_CATEGORY.label);
            await expect(this.selectors.customCategoryName).toHaveValue(expected.newCategory.name);
            if (expected.newCategory.icon !== undefined) {
                await this.checkPressed(this.selectors.categoryIcon(expected.newCategory.icon));
            }
        }
        if (expected.date !== undefined) await this.checkShown('date', shownDate(expected.date));
        if (expected.note !== undefined) await expect(this.selectors.txNote).toHaveValue(expected.note);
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
     * @example await modalPage.configureBill({ title: 'Hosting', amount: '299', every: 'yearly' });
     */
    async configureBill(config: BillForm) {
        verifyBillOptions(config);
        if (config.kind !== undefined) await this.choose('billKind', config.kind, optionLabel(config.kind));
        if (config.title !== undefined) await this.selectors.billTitle.fill(config.title);
        if (config.amount !== undefined) await this.selectors.billAmount.fill(config.amount);
        if (config.every !== undefined) await this.chooseOption('every', config.every);
        if (config.category !== undefined) await this.chooseOption('category', config.category);
        if (config.newCategory !== undefined) {
            await this.chooseNew('category', NEW_CATEGORY);
            await this.selectors.customCategoryName.fill(config.newCategory.name);
        }
        if (config.account !== undefined) await this.chooseAccount('billAccount', config.account);
        if (config.due !== undefined) await this.chooseDate('due', config.due);
        if (config.end !== undefined) await this.chooseDate('end', config.end);
        await this.checkBillForm(config);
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
     * @example await modalPage.checkBillForm({ category: 'salary', hasAccountPicker: false });
     */
    async checkBillForm(expected: BillExpectations) {
        if (expected.kind !== undefined) await this.checkShown('billKind', optionLabel(expected.kind));
        if (expected.title !== undefined) await expect(this.selectors.billTitle).toHaveValue(expected.title);
        if (expected.amount !== undefined) await expect(this.selectors.billAmount).toHaveValue(expected.amount);
        if (expected.every !== undefined) await this.checkShown('every', optionLabel(expected.every));
        if (expected.category !== undefined) await this.checkShown('category', optionLabel(expected.category));
        if (expected.newCategory !== undefined) {
            await this.checkShown('category', NEW_CATEGORY.label);
            await expect(this.selectors.customCategoryName).toHaveValue(expected.newCategory.name);
        }
        if (expected.account !== undefined) await this.checkShown('billAccount', expected.account);
        if (expected.due !== undefined) await this.checkShown('due', shownDate(expected.due));
        if (expected.end !== undefined) await this.checkShown('end', shownDate(expected.end));
        if (expected.hasAccountPicker !== undefined)
            await expect(this.selectors.selectTrigger('billAccount')).toBeVisible({
                visible: expected.hasAccountPicker,
            });
    }

    /**
     * Fills the open task form and checks that it holds what was given.
     * @param config - What to set. A field that is left out stays as it is.
     * @param config.title - Text of the task.
     * @param config.priority - High, normal or low.
     * @param config.due - Day as YYYY-MM-DD; an empty string takes it away.
     * @example await modalPage.configureTask({ title: 'Call dentist', priority: 'high', due: '' });
     */
    async configureTask(config: TaskForm) {
        verifyTaskOptions(config);
        if (config.title !== undefined) await this.selectors.taskTitle.fill(config.title);
        if (config.priority !== undefined) await this.chooseOption('priority', config.priority);
        if (config.due !== undefined) await this.chooseDate('taskDue', config.due);
        await this.checkTaskForm(config);
    }

    /**
     * Checks what the open task form holds. Only what is given is checked.
     * @param expected - What the fields should hold.
     * @param expected.title - Text of the task.
     * @param expected.priority - Chosen priority.
     * @param expected.due - Chosen day, or an empty string for none.
     * @example await modalPage.checkTaskForm({ priority: 'normal', due: '2026-06-10' });
     */
    async checkTaskForm(expected: TaskForm) {
        if (expected.title !== undefined) await expect(this.selectors.taskTitle).toHaveValue(expected.title);
        if (expected.priority !== undefined) await this.checkShown('priority', optionLabel(expected.priority));
        if (expected.due !== undefined) await this.checkShown('taskDue', shownDate(expected.due));
    }

    /**
     * Fills the open event form and checks that it holds what was given.
     * @param config - What to set. A field that is left out stays as it is.
     * @param config.title - Name of the event.
     * @param config.date - First day as YYYY-MM-DD.
     * @param config.time - HH:MM, or empty for all day.
     * @param config.repeat - How often it comes back.
     * @param config.until - Last day of a repeat, or empty for none.
     * @example await modalPage.configureEvent({ title: 'Swimming', time: '07:15', repeat: 'weekly' });
     */
    async configureEvent(config: EventForm) {
        verifyEventOptions(config);
        if (config.title !== undefined) await this.selectors.eventTitle.fill(config.title);
        if (config.date !== undefined) await this.chooseDate('evDate', config.date);
        if (config.time !== undefined) await this.chooseTime('evTime', config.time);
        if (config.repeat !== undefined) await this.chooseOption('repeat', config.repeat);
        if (config.until !== undefined) await this.chooseDate('evEnd', config.until);
        await this.checkEventForm(config);
    }

    /**
     * Checks what the open event form holds. Only what is given is checked.
     * @param expected - What the fields should hold.
     * @param expected.title - Name of the event.
     * @param expected.date - First day.
     * @param expected.time - Time as HH:MM, or an empty string for the whole day.
     * @param expected.repeat - Chosen repetition.
     * @param expected.until - Last day, or an empty string for none.
     * @example await modalPage.checkEventForm({ time: '09:30', repeat: 'weekly' });
     */
    async checkEventForm(expected: EventForm) {
        if (expected.title !== undefined) await expect(this.selectors.eventTitle).toHaveValue(expected.title);
        if (expected.date !== undefined) await this.checkShown('evDate', shownDate(expected.date));
        if (expected.time !== undefined) await this.checkShown('evTime', shownTime(expected.time));
        if (expected.repeat !== undefined) await this.checkShown('repeat', optionLabel(expected.repeat));
        if (expected.until !== undefined) await this.checkShown('evEnd', shownDate(expected.until));
    }

    /**
     * Fills the open sticky note form and checks that it holds what was given.
     * @param config - What to set. A field that is left out stays as it is.
     * @param config.title - Heading of the note.
     * @param config.body - Text of the note; "\n" starts a new line.
     * @param config.color - Position of the colour, from 0.
     * @example await modalPage.configureNote({ title: 'Door code', body: 'Ask at the desk', color: 2 });
     */
    async configureNote(config: NoteForm) {
        if (config.title !== undefined) await this.selectors.noteTitle.fill(config.title);
        if (config.body !== undefined) await this.selectors.noteBody.fill(config.body);
        if (config.color !== undefined) await this.selectors.noteColor(config.color).click();
        await this.checkNoteForm(config);
    }

    /**
     * Checks what the open sticky note form holds. Only what is given is checked.
     * @param expected - What the fields should hold.
     * @param expected.title - Heading of the note.
     * @param expected.body - Text of the note.
     * @param expected.color - Position of the chosen colour.
     * @example await modalPage.checkNoteForm({ body: 'Lentil soup' });
     */
    async checkNoteForm(expected: NoteForm) {
        if (expected.title !== undefined) await expect(this.selectors.noteTitle).toHaveValue(expected.title);
        if (expected.body !== undefined) await expect(this.selectors.noteBody).toHaveValue(expected.body);
        if (expected.color !== undefined) await this.checkPressed(this.selectors.noteColor(expected.color));
    }

    /**
     * Fills the open journal profile form and checks that it holds what was given.
     * @param config - What to set. A field that is left out stays as it is.
     * @param config.name - Name of the journal.
     * @param config.icon - One of the offered emoji.
     * @example await modalPage.configureProfile({ name: 'Business', icon: '💼' });
     */
    async configureProfile(config: ProfileForm) {
        if (config.icon !== undefined) await this.selectors.profileIcon(config.icon).click();
        if (config.name !== undefined) await this.selectors.profileName.fill(config.name);
        await this.checkProfileForm(config);
    }

    /**
     * Checks what the open journal profile form holds. Only what is given is checked.
     * @param expected - What the fields should hold.
     * @param expected.name - Name of the journal.
     * @param expected.icon - Chosen emoji.
     * @example await modalPage.checkProfileForm({ name: 'Business', icon: '💼' });
     */
    async checkProfileForm({ name, icon }: ProfileForm) {
        if (name !== undefined) await expect(this.selectors.profileName).toHaveValue(name);
        if (icon !== undefined) await this.checkPressed(this.selectors.profileIcon(icon));
    }

    /**
     * Picks a day in a calendar, or empties the field.
     * @param field - Name of the date field.
     * @param iso - Day as YYYY-MM-DD, or an empty string to press "Clear".
     * @example await modalPage.chooseDate('dashFrom', '2026-03-10');
     */
    async chooseDate(field: string, iso: string) {
        const calendar = this.selectors.calendar(field);

        await this.selectors.dateTrigger(field).click();
        await expect(calendar).toBeVisible();
        if (iso === '') {
            await this.selectors.calClear.click();
        } else {
            const first = await this.selectors.anyCalendarDay(field).getAttribute('data-test');
            const steps = monthsBetween(String(first).replace('cal-day-', ''), iso);

            for (let step = 0; step < Math.abs(steps); step += 1) {
                await (steps > 0 ? this.selectors.calNext : this.selectors.calPrev).click();
            }
            await this.selectors.calendarDay(iso).click();
        }
        await expect(calendar).toBeHidden();
    }

    /**
     * Sets a time field in its popover.
     * @param field - Name of the time field.
     * @param time - Time as HH:MM, or an empty string for the whole day.
     */
    private async chooseTime(field: string, time: string) {
        const popover = this.selectors.timePopover(field);

        await this.selectors.timeTrigger(field).click();
        await expect(popover).toBeVisible();
        if (time === '') {
            await this.selectors.timeClear.click();
        } else {
            const { period, hour, minute } = timeParts(time);
            await this.selectors.timePeriod(period).click();
            await this.selectors.timeHour(hour).click();
            await this.selectors.timeMinute(minute).click();
            await this.selectors.timeDone.click();
        }
        await expect(popover).toBeHidden();
    }

    /**
     * Picks a choice in a drop-down and waits until the drop-down shows it.
     * @param field - Name of the field.
     * @param value - Value of the choice.
     * @param label - Text the drop-down then shows.
     */
    private async choose(field: string, value: string, label: string) {
        await this.selectors.selectTrigger(field).click();
        await this.selectors.selectOption(field, value).click();
        await this.checkShown(field, label);
    }

    /**
     * Picks one of the fixed choices, which are shown with a capital first letter.
     * @param field - Name of the field.
     * @param value - Value of the choice.
     */
    private async chooseOption(field: string, value: string) {
        await this.choose(field, value, optionLabel(value));
    }

    /**
     * Chooses to make a new account or category, unless already chosen.
     * @param field - Name of the field.
     * @param option - The entry of the list that makes a new one.
     * @param option.value - Its value.
     * @param option.label - Its text.
     */
    private async chooseNew(field: string, { value, label }: { value: string; label: string }) {
        const shown = await this.selectors.shown(field).innerText();

        if (shown !== label) await this.choose(field, value, label);
    }

    /**
     * Picks an account by its name, since its id is only known to the server.
     * @param field - Name of the field.
     * @param name - Name of the account.
     */
    private async chooseAccount(field: AccountField | 'billAccount', name: string) {
        await this.selectors.selectTrigger(field).click();
        await this.selectors.selectOptionByLabel(field, name).click();
        await this.checkShown(field, name);
    }

    /**
     * Makes a named account in the transaction form.
     * @param field - Which side of the transaction it is for.
     * @param account - The new account.
     * @param account.name - Its name.
     * @param account.icon - One of the offered emoji.
     */
    private async makeAccount(field: AccountField, { name, icon }: NewAccount) {
        await this.chooseNew(field, NEW_ACCOUNT);
        if (icon !== undefined) await this.selectors.accountIcon(field, icon).click();
        await this.selectors.newAccountName(field).fill(name);
    }

    /**
     * Checks the account that the form is about to make.
     * @param field - Which side of the transaction it is for.
     * @param account - The new account.
     * @param account.name - Its name.
     * @param account.icon - Its emoji, when it should be checked.
     */
    private async checkNewAccount(field: AccountField, { name, icon }: NewAccount) {
        await this.checkShown(field, NEW_ACCOUNT.label);
        await expect(this.selectors.newAccountName(field)).toHaveValue(name);
        if (icon !== undefined) await this.checkPressed(this.selectors.accountIcon(field, icon));
    }

    /**
     * Checks what a drop-down, date or time field shows.
     * @param field - Name of the field.
     * @param text - Expected text.
     */
    private async checkShown(field: string, text: string) {
        await expect(this.selectors.shown(field)).toHaveText(text);
    }

    /**
     * Checks that a button of a set is the chosen one.
     * @param button - The button.
     */
    private async checkPressed(button: Locator) {
        await expect(button).toHaveAttribute('aria-pressed', 'true');
    }
}
