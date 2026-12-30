# Use cases

What a person does on each page, and the test that checks it. Test files are in `cypress/e2e`,
`tests/playwright` and `tests/unit`. `<page>` stands for each page in turn.

## Today

| Case                                                         | Test                                                                                         |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| An empty app offers sample data, which fills every card      | `today.cy.ts`: Shows what needs attention after sample data is loaded                        |
| Pressing Load sample data twice loads it once                | `today.cy.ts`: Loads the sample data once when pressed twice                                 |
| Load sample data refuses to wipe data added elsewhere        | `today.cy.ts`: Refuses to wipe data added in another window when Load sample data is pressed |
| Empty cards say there is nothing                             | `ui/today.spec.ts`: empty cards explain themselves                                           |
| Only overdue tasks and tasks due today are listed            | `today.cy.ts`: Lists overdue and due tasks only                                              |
| Ticking a task removes it from the list                      | `ui/today.spec.ts`: a due task can be ticked off                                             |
| Today's events only, including repeats, in time order        | `today.cy.ts`: Lists the events that fall today                                              |
| Unpaid payments of the next 7 days only                      | `today.cy.ts`: Lists unpaid payments of the next 7 days                                      |
| Overdue unpaid bills are listed and can be marked paid       | `today.cy.ts`: Lists overdue payments and lets them be marked paid                           |
| Mark paid records a purchase dated today                     | `today.cy.ts`: Records a payment marked paid as a purchase made today                        |
| Mark paid pressed twice records one payment                  | `today.cy.ts`: Records one payment when Mark paid is pressed twice                           |
| A payment already made elsewhere says so and leaves the list | `today.cy.ts`: Drops a payment that was already made elsewhere                               |
| Spent and received count this month only                     | `api/summaries.spec.ts`: today counts this month only                                        |
| A page left open overnight shows the new day on return       | `today.cy.ts`: Shows the new day when a page left open is returned to                        |
| A tick that fails leaves the task and says why               | `today.cy.ts`: Keeps a task when completing it fails                                         |
| A page that cannot load says why                             | `today.cy.ts`: Says why the day cannot be loaded                                             |
| Today and saved payments use the local time zone date        | `ui/timezone.spec.ts`: uses the local date for today and payments                            |

## Dashboard

| Case                                                            | Test                                                                              |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Empty state before accounts or spending exist                   | `dashboard.cy.ts`: Shows empty states before any accounts or transactions exist   |
| Net worth, cash flow, accounts and spending with account filter | `dashboard.cy.ts`: Shows multi-account overview and filters by individual account |
| Failed account or transaction loads report why                  | `dashboard.cy.ts`: Reports account load errors on the dashboard                   |

## Schedule

| Case                                                                        | Test                                                                               |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Add a repeating event and an all-day event; delete removes the whole series | `schedule.cy.ts`: Adds events and deletes a repeating one                          |
| Edit an event, cancel an edit, and clear its end date                       | `schedule.cy.ts`: Edits an event and clears time and end date                      |
| The delete button says when every repeat goes                               | `ui/schedule.spec.ts`: the delete button says when every repeat goes               |
| 30 days from the chosen date; an emptied date means today                   | `schedule.cy.ts`: Shows 30 days from the chosen date                               |
| Busy 30-day schedules scroll and paginate 10 per page                       | `schedule.cy.ts`: Paginates a busy 30-day schedule and resets on start date change |
| A repeat stops on its last date                                             | `schedule.cy.ts`: Lists a daily event up to its last date                          |
| The 31st falls on the last day of a shorter month                           | `schedule.cy.ts`: Lists the 31st on the last day of February                       |
| 29 February falls on the 28th in other years                                | `schedule.cy.ts`: Lists 29 February in a common year                               |
| An event ending before it starts is refused                                 | `schedule.cy.ts`: Refuses an event that ends before it starts                      |
| A title of spaces is refused                                                | `refused_input.cy.ts`: Refuses an event named with spaces                          |
| A date that does not exist is refused                                       | `api/validation.spec.ts`: refuses 30 February                                      |
| A time that does not exist is refused                                       | `api/validation.spec.ts`: refuses 24:00                                            |
| A page that cannot load says why                                            | `schedule.cy.ts`: Says why the schedule cannot be loaded                           |

## To-do

| Case                                                           | Test                                                            |
| -------------------------------------------------------------- | --------------------------------------------------------------- |
| Add with due date and priority, tick, reload, untick, delete   | `tasks.cy.ts`: Adds, completes and deletes tasks                |
| Edit a task, cancel an edit, and clear its due date            | `tasks.cy.ts`: Edits a task and clears its due date             |
| All, Open and Done show the right tasks                        | `tasks.cy.ts`: Lists the right tasks under Done                 |
| A ticked task moves between the filters                        | `tasks.cy.ts`: Moves tasks between filtered lists               |
| A title of spaces is refused                                   | `refused_input.cy.ts`: Refuses a task named with spaces         |
| A refused task stays in the form                               | `tasks.cy.ts`: Keeps what was typed when a task cannot be saved |
| Add pressed twice adds one task (every form shares the button) | `tasks.cy.ts`: Adds one task when the button is pressed twice   |
| What is typed while saving is not wiped                        | `tasks.cy.ts`: Keeps what was typed while a task was saving     |
| Delete pressed twice deletes once, without an error            | `tasks.cy.ts`: Deletes once when delete is pressed twice        |
| A task deleted elsewhere says so and leaves the list           | `tasks.cy.ts`: Drops a task that was deleted elsewhere          |
| A delete that fails leaves the task and says why               | `tasks.cy.ts`: Keeps a task when deleting it fails              |
| A page that cannot load says why                               | `tasks.cy.ts`: Says why the tasks cannot be loaded              |

## Checklists

| Case                                                         | Test                                                                  |
| ------------------------------------------------------------ | --------------------------------------------------------------------- |
| Make a list, add items, tick them, delete items and the list | `checklists.cy.ts`: Builds a list and takes it apart                  |
| Rename a checklist and cancel a rename                       | `checklists.cy.ts`: Renames a checklist and cancels without saving    |
| Untick all to use a list again                               | `checklists.cy.ts`: Resets one list to use it again                   |
| Each list keeps its own ticks                                | `ui/checklists.spec.ts`: each list keeps its own ticks                |
| Two quick ticks are both kept                                | `ui/checklists.spec.ts`: two quick ticks are both kept                |
| Nothing else changes while a change is saving                | `checklists.cy.ts`: Waits for a save before taking the next change    |
| A tick keeps items another window added                      | `ui/checklists.spec.ts`: a second window does not lose items          |
| A change made elsewhere while a tick is saving is kept       | `ui/checklists.spec.ts`: keeps a change made elsewhere during a save  |
| A list deleted elsewhere says so and goes                    | `checklists.cy.ts`: Drops a list that was deleted elsewhere           |
| A name of spaces is refused                                  | `refused_input.cy.ts`: Refuses a checklist named with spaces          |
| An item of spaces is refused                                 | `refused_input.cy.ts`: Refuses a checklist item of spaces             |
| An item that cannot be saved stays in the form               | `checklists.cy.ts`: Keeps what was typed when an item cannot be saved |
| A page that cannot load says why                             | `checklists.cy.ts`: Says why the checklists cannot be loaded          |

## Notes

| Case                                             | Test                                                                 |
| ------------------------------------------------ | -------------------------------------------------------------------- |
| Add, edit and delete; line breaks are kept       | `notes.cy.ts`: Adds, edits and deletes a note                        |
| A note can be only a title                       | `ui/notes.spec.ts`: a note can be only a title                       |
| A pinned note comes first                        | `notes.cy.ts`: Keeps a pinned note first until it is unpinned        |
| Pin pressed twice pins once                      | `notes.cy.ts`: Pins once when Pin is pressed twice                   |
| Editing keeps the pin                            | `ui/notes.spec.ts`: an edit keeps the pin                            |
| Search looks in titles and text, ignoring case   | `notes.cy.ts`: Searches for a title in other capitals                |
| A search that finds nothing says so              | `notes.cy.ts`: Searches for something no note has                    |
| Cancel leaves the note as it was                 | `notes.cy.ts`: Cancels an edit and leaves the note as it was         |
| Edit on a note far down goes to the editor       | `ui/notes.spec.ts`: editing a note brings the editor into view       |
| A note opened while another saves stays open     | `notes.cy.ts`: Keeps the note opened while another was saving        |
| Deleting the note being edited closes the editor | `ui/notes.spec.ts`: closes the editor when its note is deleted       |
| A refused change stays in the editor             | `notes.cy.ts`: Stays in the editor when a change cannot be saved     |
| A title of spaces is refused                     | `refused_input.cy.ts`: Refuses a note named with spaces              |
| Sticky notes can be dragged to reorder           | `notes.cy.ts`: Reorders sticky notes by dragging and keeps the order |
| A page that cannot load says why                 | `notes.cy.ts`: Says why the notes cannot be loaded                   |

## Money: overview

| Case                                                                        | Test                                                                                              |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Spending, transfers and bills carry through every total                     | `money_month.cy.ts`: Carries spending, transfers and bills through every total                    |
| The month picker changes the month and the year; emptied means this month   | `money_overview.cy.ts`: Changes the month and the year with it                                    |
| A half-typed month waits, where the picker is a text box                    | `money_overview.cy.ts`: Waits for a whole month where the picker is a text box                    |
| A month text box can be emptied and typed again; a half-typed one goes back | `money_overview.cy.ts`: Lets a month text box be emptied and typed again                          |
| A slow answer for a month already left is ignored                           | `money_overview.cy.ts`: Ignores the late figures of a month that was left                         |
| A save from the old month does not overwrite the newly chosen month         | `money_overview.cy.ts`: Keeps the new month when a payment from the old one finishes saving       |
| A save from the old year does not overwrite the newly chosen year table     | `money_overview.cy.ts`: Keeps the new year table when a payment from the old year finishes saving |
| Yearly and monthly average cost of recurring expenses, counting real dates  | `money_overview.cy.ts`: Works out what recurring payments cost                                    |
| Stopping a recurring payment lowers the year's total cost                   | `money_overview.cy.ts`: Lowers the yearly recurring cost when a payment is stopped                |
| Each date of a weekly payment is paid on its own                            | `money_overview.cy.ts`: Pays each due date of a weekly payment on its own                         |
| Mark paid pressed twice pays once                                           | `ui/money.spec.ts`: Mark paid pressed twice pays once                                             |
| Deleting the payment makes the bill due again                               | `money_overview.cy.ts`: Makes a bill due again when its payment is deleted                        |
| A month that cannot load shows no totals or old figures                     | `money_overview.cy.ts`: Shows no figures of the old month when the new one cannot be loaded       |
| A year that cannot load still shows the month                               | `money_overview.cy.ts`: Shows the month when the year cannot be loaded                            |

## Money: transactions

| Case                                                       | Test                                                                                           |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| A purchase leaves the account and comes back when deleted  | `transactions.cy.ts`: Takes a purchase from the account and gives it back when deleted         |
| Edit a transaction, switch kind, and cancel an edit        | `transactions.cy.ts`: Edits a transaction and cancels without saving                           |
| Use a custom category and see From/To Account on transfers | `transactions.cy.ts`: Supports custom categories and From Account / To Account transfer labels |
| A transfer is not spending                                 | `ui/money.spec.ts`: a transfer is not spending                                                 |
| Income can be recorded and deleted                         | `ui/money.spec.ts`: income can be recorded and deleted                                         |
| An expense can be backdated                                | `ui/money.spec.ts`: an expense can be backdated                                                |
| One month at a time                                        | `transactions.cy.ts`: Lists the transactions of one month                                      |
| An amount that is a word is refused                        | `transactions.cy.ts`: Refuses a transaction when the amount is a word                          |
| A negative amount is refused                               | `transactions.cy.ts`: Refuses a transaction when the amount is negative                        |
| A transfer to the same account is refused                  | `transactions.cy.ts`: Refuses a transaction when a transfer stays in the same account          |
| With no account, the form says to add one first            | `transactions.cy.ts`: Asks for an account before a transaction can be added                    |
| No account is shown as "undefined" while accounts load     | `transactions.cy.ts`: Names the accounts only once they are known                              |
| Accounts that cannot load are reported                     | `transactions.cy.ts`: Says why the accounts to choose from cannot be loaded                    |
| A page that cannot load says why                           | `transactions.cy.ts`: Says why the transactions cannot be loaded                               |

## Money: recurring

| Case                                                      | Test                                                                    |
| --------------------------------------------------------- | ----------------------------------------------------------------------- |
| Add payments with and without a last date                 | `recurring.cy.ts`: Adds payments with and without a last date           |
| Edit a recurring payment and clear its last date          | `recurring.cy.ts`: Edits a recurring payment and clears its end date    |
| Use a custom category on a recurring payment              | `recurring.cy.ts`: Supports custom categories for recurring payments    |
| Stop keeps the history; Delete removes it                 | `recurring.cy.ts`: Keeps history after Stop and removes it after Delete |
| A payment with a last date can be stopped earlier         | `recurring.cy.ts`: Stops a payment early even when it has a last date   |
| No Stop before the first date                             | `ui/money.spec.ts`: offers no Stop for a payment that has not started   |
| Expected income can be marked paid                        | `ui/money.spec.ts`: expected income can be marked paid                  |
| A month-end date falls on the last day of a shorter month | `recurring.cy.ts`: Puts a monthly payment from 2026-01-31 on 2026-02-28 |
| A last date before the first is refused                   | `recurring.cy.ts`: Refuses a payment when it ends before it starts      |
| A name of spaces is refused                               | `refused_input.cy.ts`: Refuses a recurring payment named with spaces    |
| With no account, the form says to add one first           | `recurring.cy.ts`: Asks for an account before a payment can be added    |
| Accounts that cannot load are reported                    | `recurring.cy.ts`: Says why the accounts to pay from cannot be loaded   |
| A page that cannot load says why                          | `recurring.cy.ts`: Says why the recurring payments cannot be loaded     |

## Money: accounts

| Case                                                                | Test                                                               |
| ------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Add each type, with a debt as opening balance; delete an unused one | `accounts.cy.ts`: Adds and deletes accounts                        |
| Edit an account's name, type and opening balance                    | `accounts.cy.ts`: Edits an account name and opening balance        |
| An account with a purchase is kept                                  | `accounts.cy.ts`: Keeps an account used by a purchase              |
| An account that received a transfer is kept                         | `accounts.cy.ts`: Keeps an account used by a transfer into it      |
| An account with a recurring payment is kept                         | `accounts.cy.ts`: Keeps an account used by a recurring payment     |
| An opening balance that is not an amount is refused                 | `accounts.cy.ts`: Refuses an opening balance that is not an amount |
| A name of spaces is refused                                         | `refused_input.cy.ts`: Refuses an account named with spaces        |
| A page that cannot load says why                                    | `accounts.cy.ts`: Says why the accounts cannot be loaded           |

## Settings

| Case                                                | Test                                                                         |
| --------------------------------------------------- | ---------------------------------------------------------------------------- |
| The currency applies to every page and is kept      | `settings.cy.ts`: Shows every page in the chosen currency                    |
| Large amounts are grouped the way of the currency   | `settings.cy.ts`: Groups a large amount the INR way                          |
| A currency chosen in another window shows on return | `settings.cy.ts`: Shows a currency chosen in another window when returned to |
| A currency that cannot be saved is not changed      | `settings.cy.ts`: Keeps the currency when it cannot be saved                 |
| Sample data replaces everything after confirming    | `settings.cy.ts`: Replaces the data with the sample when confirmed           |
| Declining the sample keeps the data                 | `settings.cy.ts`: Keeps the data when the sample is declined                 |
| Delete everything empties every list                | `settings.cy.ts`: Deletes everything when confirmed                          |
| Cancelling the delete keeps everything              | `settings.cy.ts`: Keeps everything when deleting is cancelled                |

## Navigation and reload

| Case                                                               | Test                                                                                                     |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| The menu and money tabs reach every page                           | `navigation.cy.ts`: Opens every page from the menu                                                       |
| The current page is marked in the menu                             | `ui/navigation.spec.ts`: the menu reaches every page                                                     |
| Reload and Back keep the right page                                | `navigation.cy.ts`: Keeps the page over a reload and the back button                                     |
| An unknown address shows Today                                     | `navigation.cy.ts`: Shows Today for the address /nothing                                                 |
| An unknown money address shows Money                               | `navigation.cy.ts`: Shows Money for the address /money/nothing                                           |
| Book covers, silk bookmark, in-book reset and spiral-pad flip work | `navigation.cy.ts`: Opens and closes book covers, bookmarks pages, resets data, and flips the spiral pad |
| Saved data survives a reload                                       | `ui/notes.spec.ts`: a note can be added                                                                  |

## Two windows

| Case                                                               | Test                                                                            |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| A window returned to shows changes made elsewhere                  | `tasks.cy.ts`: Catches up with another window when returned to                  |
| Ticking in an old window does not undo items added in another      | `checklists.cy.ts`: Keeps items added in another window                         |
| An item added while another window is saving is kept               | `ui/checklists.spec.ts`: keeps a change made elsewhere during a save            |
| Saving a note keeps what another window changed in the other field | `notes.cy.ts`: Keeps what another window changed in a field left alone          |
| Each browser workspace has its own data                            | `api/workspaces.spec.ts`: workspaces do not share data                          |
| Separate account profiles keep independent data in the UI          | `profiles.cy.ts`: Switches between isolated account profiles                    |
| Demo transport isolates separate browser profiles                  | `browser.test.ts`: keeps separate workspaces isolated and starts new ones empty |
| Changes arriving together are all kept                             | `api.test.ts`: keeps every change when two items are changed at once            |

## Loading, offline and server errors

| Case                                                         | Test                                                                             |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| A list is not called empty before it has loaded              | `loading.cy.ts`: Does not call To-do empty before it has loaded                  |
| A list is not called empty when it cannot load               | `loading.cy.ts`: Does not call To-do empty when it cannot be loaded              |
| Money claims nothing before it has loaded                    | `loading.cy.ts`: Claims nothing about money before the overview has loaded       |
| No amount is shown before the currency is known              | `loading.cy.ts`: Shows amounts only once the currency is known                   |
| A currency that cannot be read is said                       | `loading.cy.ts`: Says so when the currency cannot be read                        |
| No connection is said in plain words                         | `tasks.cy.ts`: Says so in plain words when the server cannot be reached          |
| A proxy error page is said in plain words                    | `tasks.cy.ts`: Says so in plain words when something else answers for the server |
| A failure without a reason is said in plain words            | `tasks.cy.ts`: Says so in plain words when a failure gives no reason             |
| A failed reload keeps what is already shown                  | `tasks.cy.ts`: Keeps what is shown when loading it again fails                   |
| The error goes once loading works again                      | `ui/schedule.spec.ts`: clears the error once the list loads again                |
| Saved data that cannot be read is reported as a server fault | `api.test.ts`: does not blame the request for saved data that cannot be read     |

## Keyboard only

| Case                                             | Test                                                                          |
| ------------------------------------------------ | ----------------------------------------------------------------------------- |
| The menu works with Tab and Enter                | `ui/navigation.spec.ts`: the menu works from the keyboard                     |
| Add, tick and delete a task                      | `ui/tasks.spec.ts`: a task can be added, ticked and deleted with the keyboard |
| A pressed button keeps the focus while saving    | `ui/tasks.spec.ts`: the Add button keeps the focus                            |
| A ticked checklist item keeps the focus          | `ui/checklists.spec.ts`: keeps the focus on an item ticked with the keyboard  |
| Focus moved during a save stays where it was put | `checklists.cy.ts`: Leaves the focus where it moved during a save             |

## Phone width and long text

| Case                                                                                 | Test                                                               |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| No page scrolls sideways (run at phone size too)                                     | `ui/limits.spec.ts`: <page> holds the longest names and amounts    |
| Longest names and amounts stay inside the page and cards                             | `ui/limits.spec.ts`: <page> holds the longest names and amounts    |
| On a narrow phone every amount stays whole and buttons stay in the card              | `ui/limits.spec.ts`: <page> holds them at 375 pixels               |
| With everyday data a narrow phone breaks no short word and keeps row buttons in line | `ui/limits.spec.ts`: <page> keeps everyday rows tidy at 375 pixels |
| Every page passes the accessibility check, light and dark                            | `a11y/accessibility.spec.ts`: <page> is accessible                 |

## Demo without a server

| Case                                                                | Test                                                                                         |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| A first visit shows sample data                                     | `demo/demo.spec.ts`: a first visit shows the sample data                                     |
| What a visitor already has is not replaced                          | `demo/demo.spec.ts`: leaves saved data alone                                                 |
| After Delete everything it stays empty over reloads                 | `demo/demo.spec.ts`: delete everything stays deleted                                         |
| Data is kept in the browser over a reload                           | `demo/demo.spec.ts`: keeps a task after a reload                                             |
| Two windows saving at once lose nothing                             | `demo/demo.spec.ts`: keeps what two windows add at once                                      |
| Data saved by an earlier visit moves to the new place on the device | `browser.test.ts`: moves what an earlier visit left in localStorage, and keeps no copy there |
| A device that cannot open its database says so                      | `browser.test.ts`: says so when the database refuses to open                                 |
| A device that cannot write to its database says so                  | `browser.test.ts`: says so when the database refuses to write                                |
| Works with no network once open                                     | `demo/demo.spec.ts`: keeps working without a network                                         |
| Bad input is refused as the server does                             | `demo/demo.spec.ts`: refuses bad input like the server does                                  |

## Not tested

| Case                                                | Why                                                                             |
| --------------------------------------------------- | ------------------------------------------------------------------------------- |
| Where the focus goes after a row is deleted or paid | Not handled: the row and its button are gone, so the focus returns to the page. |
| Tab order on every page                             | Only the menu and the task page are walked with the Tab key.                    |
| The menu with the Tab key in Safari                 | Safari leaves links out of the Tab order unless a setting is on.                |
| Two windows open side by side                       | A window reloads when it is returned to, not while it stays in view.            |
| The same field of one note edited in two windows    | Not handled: the last save wins.                                                |
| Real phones and real Safari                         | Only emulated sizes and the Playwright WebKit build.                            |
| Thousands of rows on one page                       | No paging in the UI; k6 load-tests the API, not thousands of rendered rows.     |
