import { By, Key, type WebDriver } from 'selenium-webdriver';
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
import {
    click,
    contentsOf,
    exists,
    fill,
    verifyContains,
    verifyShows,
    verifyText,
    visible,
    waitFor,
    waitGone,
} from '../../utils/element';
import selectors from './selectors';

type AccountField = 'account' | 'toAccount';

/**
 * Page object of the shared dialog.
 */
export class ModalPage {
    /**
     * Binds the dialogs to a browser.
     * @param driver - The browser.
     */
    constructor(private readonly driver: WebDriver) {}

    /**
     * Checks whether the dialog is shown, what it is called and what it refuses.
     * @param expected - What the dialog should be like.
     * @param expected.isOpen - False when no dialog should be left.
     * @param expected.heading - Name of the dialog.
     * @param expected.error - Part of the reason it gives for not saving.
     * @example await modal.checkDialog({ heading: 'New Task', error: 'title:' });
     */
    async checkDialog({ isOpen = true, heading, error }: { isOpen?: boolean; heading?: string; error?: string } = {}) {
        if (!isOpen) {
            await waitGone(this.driver, selectors.backdrop);
            return;
        }
        await visible(this.driver, selectors.form);
        if (heading !== undefined) await verifyText(this.driver, selectors.heading, heading);
        if (error !== undefined) await verifyContains(this.driver, selectors.error, error);
    }

    /**
     * Presses the button that saves, then checks what that led to.
     * @param options - How to press and what to expect.
     * @param options.times - 2 presses twice in a row, as someone in a hurry does.
     * @param options.shouldClose - False when the dialog should stay.
     * @param options.heading - Name that the dialog should have when it is pressed.
     * @param options.error - Reason for a refusal.
     * @example await modal.submit({ heading: 'New Task', error: 'title:' });
     */
    async submit({ times = 1, shouldClose = true, heading, error }: SubmitOptions = {}) {
        if (heading !== undefined) await this.checkDialog({ heading });

        const button = await visible(this.driver, selectors.submit);

        if (times === 2) await this.driver.actions().doubleClick(button).perform();
        else await button.click();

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
     * @example await modal.dismiss({ by: 'cancel', discard: true });
     */
    async dismiss({ by = 'cross', discard }: DismissOptions = {}) {
        switch (by) {
            case 'device':
                await this.driver.actions().sendKeys(Key.ESCAPE).perform();
                break;
            case 'backdrop':
                await this.driver.actions().move({ x: 5, y: 5 }).click().perform();
                break;
            case 'cross':
                await click(this.driver, selectors.close);
                break;
            case 'cancel':
                await click(this.driver, selectors.cancel);
                break;
        }

        if (discard !== undefined) {
            await verifyContains(this.driver, selectors.question, DISCARD_QUESTION);
            await click(this.driver, selectors.answer(discard ? 'yes' : 'no'));
        }
        await waitGone(this.driver, selectors.question);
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
     * @example await modal.configureTransaction({ kind: 'transfer', amount: '200', toAccount: 'Cash' });
     */
    async configureTransaction(config: TransactionForm) {
        verifyTransactionOptions(config);
        await this.checkDialog();
        if (config.kind !== undefined) await this.chooseOption('kind', config.kind);
        if (config.amount !== undefined) await fill(this.driver, selectors.txAmount, config.amount);
        if (config.account !== undefined) await this.chooseAccount('account', config.account);
        if (config.newAccount !== undefined) await this.makeAccount('account', config.newAccount);
        if (config.toAccount !== undefined) await this.chooseAccount('toAccount', config.toAccount);
        if (config.newToAccount !== undefined) await this.makeAccount('toAccount', config.newToAccount);
        if (config.category !== undefined) await this.chooseOption('category', config.category);
        if (config.newCategory !== undefined) {
            const { name, icon } = config.newCategory;
            await this.chooseNew('category', NEW_CATEGORY);
            if (icon !== undefined) await click(this.driver, selectors.categoryIcon(icon));
            await fill(this.driver, selectors.customCategoryName, name);
        }
        if (config.date !== undefined) await this.chooseDate('date', config.date);
        if (config.note !== undefined) await fill(this.driver, selectors.txNote, config.note);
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
     * @example await modal.checkTransactionForm({ kind: 'expense', amount: '125', note: '' });
     */
    async checkTransactionForm(expected: TransactionForm) {
        if (expected.kind !== undefined) await this.checkShown('kind', optionLabel(expected.kind));
        if (expected.amount !== undefined) await this.checkValue(selectors.txAmount, expected.amount);
        if (expected.account !== undefined) await this.checkShown('account', expected.account);
        if (expected.newAccount !== undefined) await this.checkNewAccount('account', expected.newAccount);
        if (expected.toAccount !== undefined) await this.checkShown('toAccount', expected.toAccount);
        if (expected.newToAccount !== undefined) await this.checkNewAccount('toAccount', expected.newToAccount);
        if (expected.category !== undefined) await this.checkShown('category', optionLabel(expected.category));
        if (expected.newCategory !== undefined) {
            await this.checkShown('category', NEW_CATEGORY.label);
            await this.checkValue(selectors.customCategoryName, expected.newCategory.name);
            if (expected.newCategory.icon !== undefined)
                await this.checkPressed(selectors.categoryIcon(expected.newCategory.icon));
        }
        if (expected.date !== undefined) await this.checkShown('date', shownDate(expected.date));
        if (expected.note !== undefined) await this.checkValue(selectors.txNote, expected.note);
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
     * @example await modal.configureBill({ title: 'Hosting', amount: '299', every: 'yearly' });
     */
    async configureBill(config: BillForm) {
        verifyBillOptions(config);
        await this.checkDialog();
        if (config.kind !== undefined) await this.choose('billKind', config.kind, optionLabel(config.kind));
        if (config.title !== undefined) await fill(this.driver, selectors.billTitle, config.title);
        if (config.amount !== undefined) await fill(this.driver, selectors.billAmount, config.amount);
        if (config.every !== undefined) await this.chooseOption('every', config.every);
        if (config.category !== undefined) await this.chooseOption('category', config.category);
        if (config.newCategory !== undefined) {
            await this.chooseNew('category', NEW_CATEGORY);
            await fill(this.driver, selectors.customCategoryName, config.newCategory.name);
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
     * @example await modal.checkBillForm({ category: 'salary', hasAccountPicker: false });
     */
    async checkBillForm(expected: BillExpectations) {
        if (expected.kind !== undefined) await this.checkShown('billKind', optionLabel(expected.kind));
        if (expected.title !== undefined) await this.checkValue(selectors.billTitle, expected.title);
        if (expected.amount !== undefined) await this.checkValue(selectors.billAmount, expected.amount);
        if (expected.every !== undefined) await this.checkShown('every', optionLabel(expected.every));
        if (expected.category !== undefined) await this.checkShown('category', optionLabel(expected.category));
        if (expected.newCategory !== undefined) {
            await this.checkShown('category', NEW_CATEGORY.label);
            await this.checkValue(selectors.customCategoryName, expected.newCategory.name);
        }
        if (expected.account !== undefined) await this.checkShown('billAccount', expected.account);
        if (expected.due !== undefined) await this.checkShown('due', shownDate(expected.due));
        if (expected.end !== undefined) await this.checkShown('end', shownDate(expected.end));
        if (expected.hasAccountPicker !== undefined) {
            /**
             * Tells whether the form offers accounts.
             * @returns True when it does.
             */
            const read = () => exists(this.driver, selectors.select('billAccount'));
            await verifyShows(this.driver, read, expected.hasAccountPicker);
        }
    }

    /**
     * Fills the open task form and checks that it holds what was given.
     * @param config - What to set. A field that is left out stays as it is.
     * @param config.title - Text of the task.
     * @param config.priority - High, normal or low.
     * @param config.due - Day as YYYY-MM-DD; an empty string takes it away.
     * @example await modal.configureTask({ title: 'Call dentist', priority: 'high', due: '' });
     */
    async configureTask(config: TaskForm) {
        verifyTaskOptions(config);
        await this.checkDialog();
        if (config.title !== undefined) await fill(this.driver, selectors.taskTitle, config.title);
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
     * @example await modal.checkTaskForm({ priority: 'normal', due: '2026-06-10' });
     */
    async checkTaskForm({ title, priority, due }: TaskForm) {
        if (title !== undefined) await this.checkValue(selectors.taskTitle, title);
        if (priority !== undefined) await this.checkShown('priority', optionLabel(priority));
        if (due !== undefined) await this.checkShown('taskDue', shownDate(due));
    }

    /**
     * Fills the open event form and checks that it holds what was given.
     * @param config - What to set. A field that is left out stays as it is.
     * @param config.title - Name of the event.
     * @param config.date - First day as YYYY-MM-DD.
     * @param config.time - HH:MM, or empty for all day.
     * @param config.repeat - How often it comes back.
     * @param config.until - Last day of a repeat, or empty for none.
     * @example await modal.configureEvent({ title: 'Swimming', time: '07:15', repeat: 'weekly' });
     */
    async configureEvent(config: EventForm) {
        verifyEventOptions(config);
        await this.checkDialog();
        if (config.title !== undefined) await fill(this.driver, selectors.eventTitle, config.title);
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
     * @example await modal.checkEventForm({ time: '09:30', repeat: 'weekly' });
     */
    async checkEventForm({ title, date, time, repeat, until }: EventForm) {
        if (title !== undefined) await this.checkValue(selectors.eventTitle, title);
        if (date !== undefined) await this.checkShown('evDate', shownDate(date));
        if (time !== undefined) await this.checkShown('evTime', shownTime(time));
        if (repeat !== undefined) await this.checkShown('repeat', optionLabel(repeat));
        if (until !== undefined) await this.checkShown('evEnd', shownDate(until));
    }

    /**
     * Fills the open sticky note form and checks that it holds what was given.
     * @param config - What to set. A field that is left out stays as it is.
     * @param config.title - Heading of the note.
     * @param config.body - Text of the note; "\n" starts a new line.
     * @param config.color - Position of the colour, from 0.
     * @example await modal.configureNote({ title: 'Door code', body: 'Ask at the desk', color: 2 });
     */
    async configureNote(config: NoteForm) {
        await this.checkDialog();
        if (config.title !== undefined) await fill(this.driver, selectors.noteTitle, config.title);
        if (config.body !== undefined) await fill(this.driver, selectors.noteBody, config.body);
        if (config.color !== undefined) await click(this.driver, selectors.noteColor(config.color));
        await this.checkNoteForm(config);
    }

    /**
     * Checks what the open sticky note form holds. Only what is given is checked.
     * @param expected - What the fields should hold.
     * @param expected.title - Heading of the note.
     * @param expected.body - Text of the note.
     * @param expected.color - Position of the chosen colour.
     * @example await modal.checkNoteForm({ body: 'Lentil soup' });
     */
    async checkNoteForm({ title, body, color }: NoteForm) {
        if (title !== undefined) await this.checkValue(selectors.noteTitle, title);
        if (body !== undefined) await this.checkValue(selectors.noteBody, body);
        if (color !== undefined) await this.checkPressed(selectors.noteColor(color));
    }

    /**
     * Fills the open journal profile form and checks that it holds what was given.
     * @param config - What to set. A field that is left out stays as it is.
     * @param config.name - Name of the journal.
     * @param config.icon - One of the offered emoji.
     * @example await modal.configureProfile({ name: 'Business', icon: '💼' });
     */
    async configureProfile(config: ProfileForm) {
        await this.checkDialog();
        if (config.icon !== undefined) await click(this.driver, selectors.profileIcon(config.icon));
        if (config.name !== undefined) await fill(this.driver, selectors.profileName, config.name);
        await this.checkProfileForm(config);
    }

    /**
     * Checks what the open journal profile form holds. Only what is given is checked.
     * @param expected - What the fields should hold.
     * @param expected.name - Name of the journal.
     * @param expected.icon - Chosen emoji.
     * @example await modal.checkProfileForm({ name: 'Business', icon: '💼' });
     */
    async checkProfileForm({ name, icon }: ProfileForm) {
        if (name !== undefined) await this.checkValue(selectors.profileName, name);
        if (icon !== undefined) await this.checkPressed(selectors.profileIcon(icon));
    }

    /**
     * Picks a day in a calendar, or empties the field.
     * @param field - Name of the date field.
     * @param iso - Day as YYYY-MM-DD, or an empty string to press "Clear".
     * @example await modal.chooseDate('due', '2026-03-10');
     */
    async chooseDate(field: string, iso: string) {
        await click(this.driver, selectors.date(field));
        await visible(this.driver, selectors.calendar(field));
        if (iso === '') {
            await click(this.driver, selectors.calClear);
        } else {
            const first = await visible(this.driver, selectors.anyCalendarDay(field));
            const day = String(await first.getAttribute('data-test')).replace('cal-day-', '');
            const steps = monthsBetween(day, iso);

            for (let step = 0; step < Math.abs(steps); step += 1) {
                await click(this.driver, steps > 0 ? selectors.calNext : selectors.calPrev);
            }
            await click(this.driver, selectors.calendarDay(iso));
        }
        await waitGone(this.driver, selectors.calendar(field));
    }

    /**
     * Sets a time field in its popover.
     * @param field - Name of the time field.
     * @param time - Time as HH:MM, or an empty string for the whole day.
     */
    private async chooseTime(field: string, time: string) {
        await click(this.driver, selectors.time(field));
        await visible(this.driver, selectors.timePopover(field));
        if (time === '') {
            await click(this.driver, selectors.timeClear);
        } else {
            const { period, hour, minute } = timeParts(time);
            await click(this.driver, selectors.timePeriod(period));
            await click(this.driver, selectors.timeHour(hour));
            await click(this.driver, selectors.timeMinute(minute));
            await click(this.driver, selectors.timeDone);
        }
        await waitGone(this.driver, selectors.timePopover(field));
    }

    /**
     * Picks a choice in a drop-down and waits until the drop-down shows it.
     * @param field - Name of the field.
     * @param value - Value of the choice.
     * @param label - Text the drop-down then shows.
     */
    private async choose(field: string, value: string, label: string) {
        await click(this.driver, selectors.select(field));
        await click(this.driver, selectors.option(field, value));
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
        await visible(this.driver, selectors.shown(field));
        const [shown] = await contentsOf(this.driver, selectors.shown(field));

        if (shown !== label) await this.choose(field, value, label);
    }

    /**
     * Picks an account by its name, since its id is only known to the server.
     * @param field - Name of the field.
     * @param name - Name of the account.
     */
    private async chooseAccount(field: AccountField | 'billAccount', name: string) {
        await click(this.driver, selectors.select(field));
        const option = await waitFor(
            this.driver,
            async () => {
                const names = await this.driver.findElements(By.css(selectors.optionNames(field)));

                for (const candidate of names) {
                    if ((await candidate.getAttribute('textContent')) === name) return candidate;
                }
                return undefined;
            },
            `No account "${name}" is offered for ${field}`,
        );

        await option.click();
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
        if (icon !== undefined) await click(this.driver, selectors.accountIcon(field, icon));
        await fill(this.driver, selectors.newAccountName(field), name);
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
        await this.checkValue(selectors.newAccountName(field), name);
        if (icon !== undefined) await this.checkPressed(selectors.accountIcon(field, icon));
    }

    /**
     * Checks what a drop-down, date or time field shows.
     * @param field - Name of the field.
     * @param text - Expected text.
     */
    private async checkShown(field: string, text: string) {
        await verifyText(this.driver, selectors.shown(field), text);
    }

    /**
     * Checks what a field holds.
     * @param css - The field.
     * @param value - Expected value.
     */
    private async checkValue(css: string, value: string) {
        /**
         * Reads what the field holds.
         * @returns Its value.
         */
        const read = async () => (await visible(this.driver, css)).getAttribute('value');

        await verifyShows(this.driver, read, value);
    }

    /**
     * Checks that a button of a set is the chosen one.
     * @param css - The button.
     */
    private async checkPressed(css: string) {
        /**
         * Reads whether the choice is the chosen one.
         * @returns Its aria-pressed value.
         */
        const read = async () => (await visible(this.driver, css)).getAttribute('aria-pressed');

        await verifyShows(this.driver, read, 'true');
    }
}
