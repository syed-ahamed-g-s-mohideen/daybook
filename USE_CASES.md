# Use cases

What a person does across the 6-chapter Open-Book & Modal app (`Today`, `Dashboard`, `Schedule`, `Notes`, `Money`,
`Journal`), and the test that checks it. Test files are in `cypress/e2e`, `tests/playwright` and `tests/unit`. `<page>`
stands for each chapter in turn. `npm run check:use-cases` checks that every test in this list exists and is not
skipped. It does not run them.

## Sign in and sign up

| Case                                                       | Test                                                                                                       |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| The listed account opens the sample book, and can sign out | `ui/signin.spec.ts`: the listed account opens the sample book                                              |
| A wrong password is refused                                | `ui/signin.spec.ts`: a wrong password is refused                                                           |
| Password rules are ticked off as they are met              | `ui/signin.spec.ts`: the password rules are ticked off as they are met                                     |
| A new account has an empty book without reset or sample    | `ui/signin.spec.ts`: a new account starts with an empty book                                               |
| The username rule is shown before the form is sent         | `ui/signin.spec.ts`: the username rule is shown before the book can be made                                |
| A forgotten password is replaced with the recovery code    | `ui/signin.spec.ts`: a forgotten password is replaced with the recovery code                               |
| The same works in the demo, without a server               | `demo/demo.spec.ts`: a forgotten password is replaced in the demo                                          |
| A wrong recovery code is refused                           | `ui/signin.spec.ts`: a wrong recovery code is refused                                                      |
| A code that was not written down is shown again            | `ui/signin.spec.ts`: a recovery code that was not written down is shown again                              |
| The code can be copied, and stays until it is kept         | `signin.cy.ts`: Copies the recovery code, and keeps it on the page until the server knows                  |
| Every page of the sign-in book is readable, light and dark | `a11y/accessibility.spec.ts`: every page passes                                                            |
| Five wrong passwords lock the book for a while             | `ui/signin.spec.ts`: five wrong passwords lock the book for a while                                        |
| Guesses sent all at once count too                         | `unit/recovery.test.ts`: counts guesses that are sent all at once                                          |
| A new password signs every other window out                | `unit/recovery.test.ts`: sets a new password, signs in, and signs every other window out                   |
| Signing up on a phone keeps a profile for that account     | `signin.cy.ts`: Signs up on a phone, one page at a time, and keeps a profile of its own                    |
| An ended session asks for a sign in again                  | `signin.cy.ts`: Asks to sign in again when the session has ended                                           |
| A server that cannot answer is named on the sign-in page   | `signin.cy.ts`: Says so when the server cannot be asked who is signed in                                   |
| A failed sign out keeps the session and says so            | `signin.cy.ts`: Stays signed in when signing out fails                                                     |
| A colour chosen on the sign-in page is kept by the book    | `signin.cy.ts`: Chooses a colour on a page of the sign-in book, which the book keeps                       |
| The shut book signs out from its cover                     | `signin.cy.ts`: Signs out from the cover of the shut book, and says so when that fails                     |
| A window of one account stays out of the next one's book   | `ui/signin.spec.ts`: a window of one account stays out of the book of the next                             |
| The server refuses a window of an earlier account          | `unit/accounts.test.ts`: keeps a window of one account out of the book of another that has signed in since |
| Words one account could not save are not shown to the next | `unit/web/entrySaver.test.ts`: keeps the words of one account from the next one                            |
| No account can reach the books of another                  | `unit/accounts.test.ts`: gives a new account an empty book that no other account can reach                 |

## Today

| Case                                                             | Test                                                                                           |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Empty states and sample data fill an empty app with updated KPIs | `today.cy.ts`: Shows empty states and loads sample data with updated KPIs                      |
| Sample data fills an empty app (Playwright)                      | `ui/today.spec.ts`: sample data fills an empty app                                             |
| Empty cards explain themselves                                   | `ui/today.spec.ts`: empty cards explain themselves                                             |
| Today is laid out in order                                       | `ui/today.spec.ts`: the day is laid out in order                                               |
| Ticking a due task completes it                                  | `ui/today.spec.ts`: a due task can be ticked off                                               |
| Overdue, paid, and out-of-window recurring bills overview        | `today.cy.ts`: Displays overdue, paid, and out-of-window recurring bills overview              |
| Mark recurring bills paid and update Today KPIs                  | `recurring.cy.ts`: Marks recurring bills paid and updates Today KPIs                           |
| A coming payment can be marked paid                              | `ui/today.spec.ts`: a coming payment can be marked paid                                        |
| A bill paid across the year boundary settles January             | `ui/today.spec.ts`: a bill paid across the year boundary settles January                       |
| Spent and received count this month only                         | `api/summaries.spec.ts`: today counts this month only                                          |
| Today and saved payments use the local time zone date            | `ui/timezone.spec.ts`: uses the local date for today and payments                              |
| Quick-add modals on Today and tablet spread layout               | `today.cy.ts`: Supports quick-add modals on Today and renders tablet spread cleanly            |
| Overdue, paid, and future bills with edit and delete             | `recurring.cy.ts`: Handles overdue, paid, and future bills with edit and delete                |
| A recurring payment that has ended                               | `recurring.cy.ts`: Shows that a recurring payment has ended                                    |
| A recurring payment with a chosen first date                     | `recurring.cy.ts`: Adds a recurring payment with a chosen first date                           |
| Account selector for multiple accounts and custom bill category  | `recurring.cy.ts`: Shows account selector for multiple accounts and saves custom bill category |

### Tasks (in Today chapter)

| Case                                                           | Test                                                                               |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Add, order by priority, toggle, edit, and delete tasks         | `tasks.cy.ts`: Adds, orders by priority, toggles, edits, and deletes tasks         |
| Persist task edits, completion, and cleared due date on reload | `tasks.cy.ts`: Persists task edits, completion, and cleared due date across reload |
| Every one of twelve tasks can be reached                       | `tasks.cy.ts`: Reaches every one of twelve tasks                                   |
| Filter tasks by open and done                                  | `tasks.cy.ts`: Filters by open and done                                            |
| Tasks of one priority are ordered by date                      | `tasks.cy.ts`: Orders tasks of one priority by date                                |
| Every task shows on the back of the notebook too               | `tasks.cy.ts`: Shows every task on the back of the notebook too                    |
| Today lists what is due, with all tasks behind it              | `tasks.cy.ts`: Shows the due tasks on Today and all of them behind it              |
| Add a task through the modal                                   | `ui/tasks.spec.ts`: a task can be added                                            |
| Mark tasks done and reopen them                                | `ui/tasks.spec.ts`: tasks can be marked done and reopened                          |
| Edit a task through the modal                                  | `ui/tasks.spec.ts`: a task can be edited                                           |
| Delete a task                                                  | `ui/tasks.spec.ts`: a task can be deleted                                          |
| A blank task title is refused                                  | `ui/tasks.spec.ts`: a blank title is refused                                       |

## Checklists

| Case                                                         | Test                                                                         |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Make a list, add items, tick them, delete items and the list | `checklists.cy.ts`: Builds a list and takes it apart                         |
| Rename a checklist and cancel a rename                       | `checklists.cy.ts`: Renames a checklist and cancels without saving           |
| Untick all to use a list again                               | `checklists.cy.ts`: Resets one list to use it again                          |
| Each list keeps its own ticks                                | `ui/checklists.spec.ts`: each list keeps its own ticks                       |
| Two quick ticks are both kept                                | `ui/checklists.spec.ts`: two quick ticks are both kept                       |
| Nothing else changes while a change is saving                | `checklists.cy.ts`: Waits for a save before taking the next change           |
| A tick keeps items another window added                      | `ui/checklists.spec.ts`: a second window does not lose items                 |
| A change made elsewhere while a tick is saving is kept       | `ui/checklists.spec.ts`: keeps a change made elsewhere during a save         |
| A list deleted elsewhere says so and goes                    | `checklists.cy.ts`: Drops a list that was deleted elsewhere                  |
| A checklist or an item of spaces is refused                  | `refused_input.cy.ts`: Refuses a checklist and an item of spaces             |
| An item that cannot be saved stays in the form               | `checklists.cy.ts`: Keeps what was typed when an item cannot be saved        |
| A page that cannot load says why                             | `checklists.cy.ts`: Says why the checklists cannot be loaded                 |
| A ticked item keeps the focus                                | `ui/checklists.spec.ts`: keeps the focus on an item ticked with the keyboard |
| Focus moved during a save stays where it was put             | `checklists.cy.ts`: Leaves the focus where it moved during a save            |
| Items another window added are kept by a tick here           | `checklists.cy.ts`: Keeps items added in another window                      |

## Dashboard

| Case                                                         | Test                                                                                         |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Empty states before accounts or transactions exist           | `dashboard.cy.ts`: Shows empty states when no data exists                                    |
| Multi-account overview and individual account filter         | `dashboard.cy.ts`: Computes multi-account overview and filters by individual account         |
| Dashboard summarizes net worth, cash flow, and categories    | `ui/money.spec.ts`: the dashboard summarizes finances                                        |
| Date range presets and custom calendar range filter spending | `dashboard.cy.ts`: Filters spending by date range presets and custom calendar range          |
| Overview totals and account/range filters sync with Money    | `money_overview.cy.ts`: Keeps overview totals and account/range filters synced with Money    |
| Overview stays consistent during slow network requests       | `money_overview.cy.ts`: Shows the same totals while one list loads slowly and after a reload |

## Schedule

| Case                                                           | Test                                                                                     |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Add, edit, and delete events across series and 30-day agenda   | `schedule.cy.ts`: Adds, edits, and deletes events across series and 30-day agenda        |
| Weekly event appears on every week                             | `ui/schedule.spec.ts`: a weekly event is listed on every week                            |
| Untimed event displays All Day                                 | `ui/schedule.spec.ts`: an untimed event shows All Day                                    |
| Edit an event through the modal                                | `ui/schedule.spec.ts`: an event can be edited                                            |
| Delete an entry removes the event                              | `ui/schedule.spec.ts`: deleting an entry removes the event                               |
| 30-day agenda paginates across PC, tablet, and phone viewports | `schedule.cy.ts`: Paginates 30-day rolling agenda across PC, tablet, and phone viewports |
| Agenda pager turns sub-pages                                   | `ui/schedule.spec.ts`: the agenda pager turns sub-pages                                  |
| Error clears once the list loads again                         | `ui/schedule.spec.ts`: clears the error once the list loads again                        |
| A date that does not exist is refused                          | `api/validation.spec.ts`: refuses 30 February                                            |
| A time that does not exist is refused                          | `api/validation.spec.ts`: refuses 24:00                                                  |
| An event two months ahead can be found and deleted             | `schedule.cy.ts`: Finds and deletes an event two months ahead                            |
| The list holds thirty days, today included                     | `schedule.cy.ts`: Lists thirty days, today included                                      |
| The 31st falls on the last day of a shorter month              | `schedule.cy.ts`: Puts a monthly event of the 31st on the last day of February           |
| An event that ends before it starts is refused                 | `schedule.cy.ts`: Refuses an event that ends before it starts                            |
| An event can repeat until a chosen day                         | `schedule.cy.ts`: Repeats an event until the chosen day                                  |
| Every repeating event is listed                                | `schedule.cy.ts`: Lists every repeating event                                            |

## Notes

| Case                                                               | Test                                                                            |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Create, edit, pin, unpin, and delete sticky notes                  | `notes.cy.ts`: Creates, edits, pins, unpins, and deletes sticky notes           |
| A note can be added                                                | `ui/notes.spec.ts`: a note can be added                                         |
| A note can be only a title                                         | `ui/notes.spec.ts`: a note can be only a title                                  |
| A pinned note moves to Pinned Notes                                | `ui/notes.spec.ts`: a pinned note moves to Pinned Notes                         |
| A note can be edited while keeping its pin                         | `ui/notes.spec.ts`: an edit keeps the pin                                       |
| A refused edit keeps what was typed                                | `ui/notes.spec.ts`: a refused edit keeps what was typed                         |
| Search across pinned and unpinned notes and handle no matches      | `notes.cy.ts`: Searches across pinned and unpinned notes and handles no matches |
| Reorder and pin/unpin sticky notes by drag and drop                | `notes.cy.ts`: Reorders and pins/unpins notes via drag and drop                 |
| Dropping a note that is gone changes nothing                       | `notes.cy.ts`: Ignores the drop of a note that another window has deleted       |
| Sticky notes can be reordered by dragging (Playwright)             | `ui/notes.spec.ts`: sticky notes can be reordered by dragging                   |
| Paginate pinned and unpinned sticky notes across viewports         | `notes.cy.ts`: Paginates pinned and unpinned sticky notes across viewports      |
| The order from before the new look is kept                         | `notes.cy.ts`: Keeps the order from before the new look                         |
| A note keeps its color when others move                            | `notes.cy.ts`: Keeps the color of a note when others move                       |
| Saving a note keeps what another window changed in the other field | `notes.cy.ts`: Keeps what another window changed in a field left alone          |
| A long note can be read without the editor                         | `notes.cy.ts`: Shows the whole of a long note                                   |
| Notes can be put in order without dragging                         | `keyboard.cy.ts`: Moves a note with its buttons                                 |

## Money

| Case                                                           | Test                                                                                                |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Multi-account tiles and balances on Money                      | `accounts.cy.ts`: Shows multi-account tiles and balances on Money                                   |
| Custom from and to accounts with icons via transaction modal   | `accounts.cy.ts`: Creates custom from and to accounts with icons via transaction modal              |
| Auto-create a Bank account when adding a bill with no accounts | `accounts.cy.ts`: Auto-creates a Bank account when adding a recurring bill with no accounts         |
| Record income, expense, transfer, edit transfer to expense     | `transactions.cy.ts`: Records income, expense, and transfer, edits transfer to expense, and deletes |
| Custom categories and icons in transactions                    | `transactions.cy.ts`: Supports custom categories and icons in transactions                          |
| Edit a transfer                                                | `transactions.cy.ts`: Edits a transfer                                                              |
| A category without an icon shows a label                       | `transactions.cy.ts`: Shows a label icon for a category without one                                 |
| Restore account balance when a transaction is deleted          | `transactions.cy.ts`: Restores account balance when a transaction is deleted                        |
| Switch between previous, next, current, and all months         | `money_month.cy.ts`: Switches between previous, next, current, and all months                       |
| Filter ledger by type and category and reset filters           | `money_month.cy.ts`: Filters ledger by type and category and resets filters                         |
| Paginate transaction ledger across PC, tablet, and phone       | `money_month.cy.ts`: Paginates transaction ledger across PC, tablet, and phone viewports            |
| Build a month of money from an empty app                       | `ui/money.spec.ts`: a month of money from an empty app                                              |
| Expense comes out of the account balance                       | `ui/money.spec.ts`: an expense comes out of the account                                             |
| A transfer is not counted as spending                          | `ui/money.spec.ts`: a transfer is not spending                                                      |
| Income can be recorded and deleted                             | `ui/money.spec.ts`: income can be recorded and deleted                                              |
| An expense can be backdated                                    | `ui/money.spec.ts`: an expense can be backdated                                                     |
| Transactions are grouped by month                              | `ui/money.spec.ts`: transactions are listed by month                                                |
| Ledger filters narrow entries by type and category             | `ui/money.spec.ts`: ledger filters narrow by type and category                                      |
| Add, edit, and delete a recurring bill                         | `ui/money.spec.ts`: a recurring bill can be added edited and deleted                                |
| Mark paid pressed twice pays once                              | `ui/money.spec.ts`: Mark paid pressed twice pays once                                               |
| A payment marked by mistake can be undone                      | `ui/money.spec.ts`: a payment marked by mistake can be undone                                       |
| Month totals, dues and the year follow a payment               | `month.cy.ts`: Adds up what came in, went out and is still to pay                                   |
| Each weekly due date is paid on its own                        | `month.cy.ts`: Pays each due date of a weekly payment on its own                                    |
| A bill of an older month can be paid                           | `month.cy.ts`: Pays a bill of an older month                                                        |
| Deleting a payment makes its bill due again                    | `month.cy.ts`: Makes a bill due again when its payment is deleted                                   |
| Another month and year can be shown                            | `month.cy.ts`: Changes the month and the year with it                                               |
| A month can be typed where there is no picker                  | `month.cy.ts`: Waits for a whole month where the picker is a text box                               |
| A monthly payment from 2026-01-31 falls on 2026-02-28          | `month.cy.ts`: Puts a monthly payment from 2026-01-31 on 2026-02-28                                 |
| A monthly payment from 2026-01-31 falls on 2026-04-30          | `month.cy.ts`: Puts a monthly payment from 2026-01-31 on 2026-04-30                                 |
| A yearly payment from 2024-02-29 falls on 2026-02-28           | `month.cy.ts`: Puts a yearly payment from 2024-02-29 on 2026-02-28                                  |
| A yearly payment from 2024-02-29 falls on 2028-02-29           | `month.cy.ts`: Puts a yearly payment from 2024-02-29 on 2028-02-29                                  |
| No totals are shown before the payments load                   | `month.cy.ts`: Shows no totals before the payments have loaded                                      |
| The month adds up and follows a payment (Playwright)           | `ui/money.spec.ts`: the month adds up and follows a payment                                         |
| Recurring income and expenses are listed and stopped           | `recurring.cy.ts`: Lists, stops and deletes recurring income and expenses                           |
| Stop is offered only while a payment runs                      | `recurring.cy.ts`: Offers Stop only while a payment runs                                            |
| Type and last date of a payment can be changed                 | `recurring.cy.ts`: Changes the type and the last date of a recurring payment                        |
| A payment may not end before it starts                         | `recurring.cy.ts`: Refuses a payment that ends before it starts                                     |
| A payment already made elsewhere says so and is shown as paid  | `recurring.cy.ts`: Drops a payment that was already made elsewhere                                  |
| A list of payments that failed is not called empty             | `recurring.cy.ts`: Does not call the list empty when it cannot be loaded                            |
| A recurring payment can be stopped (Playwright)                | `ui/money.spec.ts`: a recurring payment can be stopped                                              |
| Accounts of every type can be added and deleted                | `accounts.cy.ts`: Adds and deletes accounts                                                         |
| An account can be renamed and its balance corrected            | `accounts.cy.ts`: Renames an account and corrects its opening balance                               |
| An account with a purchase is kept                             | `accounts.cy.ts`: Keeps an account used by a purchase                                               |
| An account that a transfer went to is kept                     | `accounts.cy.ts`: Keeps an account used by a transfer into it                                       |
| An account with a recurring payment is kept                    | `accounts.cy.ts`: Keeps an account used by a recurring payment                                      |
| A wrong opening balance is refused                             | `accounts.cy.ts`: Refuses an opening balance that is not an amount                                  |
| Accounts that failed to load are not called empty              | `accounts.cy.ts`: Does not call the list empty when it cannot be loaded                             |
| An account in use is kept (Playwright)                         | `ui/money.spec.ts`: an account in use is kept                                                       |
| The reason of a refusal is brought into view                   | `accounts.cy.ts`: Brings the reason of a refusal into view                                          |

## Journal

| Case                                                                      | Test                                                                                    |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| A day is saved as it is written and is there after a reload               | `journal.cy.ts`: Saves the words and the mood as they are written                       |
| A day is saved as it is written (Playwright)                              | `ui/journal.spec.ts`: an entry is saved as it is written                                |
| The arrows walk through the days and Today comes back                     | `journal.cy.ts`: Walks through the days with the arrows and comes back to today         |
| A quick change of day or chapter loses no words                           | `journal.cy.ts`: Loses no words when the day or the chapter changes at once             |
| Turning to another chapter keeps what was typed                           | `ui/journal.spec.ts`: turning to another chapter loses no words                         |
| Words go to the journal they were written in                              | `journal.cy.ts`: Keeps each journal to its own words                                    |
| A failed save is shown and can be tried again                             | `journal.cy.ts`: Says when an entry is not saved and saves it on another try            |
| Words typed during a save are sent after it                               | `journal.cy.ts`: Sends what was typed while a save was on its way                       |
| A slow load does not bring old words back                                 | `journal.cy.ts`: Does not let a slow load undo a save                                   |
| A day without words or mood is removed                                    | `journal.cy.ts`: Removes a day that is emptied of words and mood                        |
| An earlier day opens from the list of a later page                        | `journal.cy.ts`: Opens an earlier day from the list of a later page                     |
| An earlier day opens on a tablet                                          | `journal.cy.ts`: Opens an earlier day on a tablet                                       |
| Deleted data does not come back from an unsent day                        | `journal.cy.ts`: Does not bring words back after everything is deleted                  |
| Words written during a delete are kept and shown if the server takes them | `journal.cy.ts`: Shows what the server takes while everything is being deleted          |
| A day written past midnight stays the same day                            | `journal.cy.ts`: Stays on its day while it is written past midnight                     |
| Closing asks first on unsaved words and hiding sends them                 | `journal.cy.ts`: Asks before closing on unsaved words and sends them when hidden        |
| A journal that did not load cannot be written over                        | `journal.cy.ts`: Takes no words before the journal has loaded                           |
| The API keeps one entry for each day                                      | `api/journal.spec.ts`: the entry of a day is saved, replaced and removed                |
| Only words that are still waiting are dropped by a delete                 | `web/entrySaver.test.ts`: drops what is still waiting and reports what the server takes |
| Data saved before the journal still loads                                 | `stores.test.ts`: loads with an empty journal beside what was saved                     |

## Profiles, currency, theme and workspace data

| Case                                                               | Test                                                                                         |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Create, switch, isolate, and clear journal profiles                | `profiles.cy.ts`: Creates, switches, isolates, and clears journal profiles                   |
| Default cookie, external cookie, and partial localStorage metadata | `profiles.cy.ts`: Handles default cookie, external cookie, and partial localStorage metadata |
| Cycle book themes on open and closed covers and persist on reload  | `settings.cy.ts`: Cycles book themes on open and closed covers and persists across reload    |
| Currency applies everywhere across chapters and reloads            | `settings.cy.ts`: Switches currency formatting across chapters and reloads                   |
| Currency applies everywhere (Playwright)                           | `ui/settings.spec.ts`: the currency applies everywhere                                       |
| Clear workspace data from the profile menu                         | `settings.cy.ts`: Clears workspace data from the profile menu                                |
| Error banner appears when saving currency fails                    | `settings.cy.ts`: Shows error banner when saving currency fails                              |
| Theme toggle cycles book themes                                    | `ui/settings.spec.ts`: the theme toggle cycles book themes                                   |
| Reset button restores sample data                                  | `ui/settings.spec.ts`: reset button restores sample data                                     |
| Clear workspace empties all data                                   | `ui/settings.spec.ts`: clear workspace empties all data                                      |

## Protecting what the person has

| Case                                                            | Test                                                                                |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Reset asks before it replaces everything                        | `protect_data.cy.ts`: Asks before Reset replaces everything                         |
| Clear Workspace Data asks, and says when everything was deleted | `protect_data.cy.ts`: Asks before the workspace is cleared and says when it is done |
| Sample data never replaces what another window added            | `protect_data.cy.ts`: Does not load sample data over what another window added      |
| Closing a dialog asks before it throws away what was typed      | `protect_data.cy.ts`: Asks before a dialog throws away what was typed               |
| An entry that another window deleted can be saved as new        | `protect_data.cy.ts`: Offers to save an entry as new when another window deleted it |
| Pressing save twice saves once                                  | `protect_data.cy.ts`: Saves an entry once when the button is pressed twice          |
| Pressing the pin twice pins once                                | `protect_data.cy.ts`: Pins a note once when the pin is pressed twice                |
| Pressing delete twice deletes once                              | `protect_data.cy.ts`: Deletes a note once when the button is pressed twice          |
| A refused transaction does not make its new accounts twice      | `protect_data.cy.ts`: Does not make new accounts again after a refused transaction  |

## Loading, errors and refused input

| Case                                                                | Test                                                                                                         |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| API error banner on `/api/today` failure recovers on retry          | `loading.cy.ts`: Shows API error banner on /api/today failure and recovers on retry                          |
| Plain-language API errors when actions or settings fail             | `loading.cy.ts`: Reports plain-language API errors when actions or settings fail                             |
| Slow response loads cleanly without premature crash                 | `loading.cy.ts`: Loads cleanly without premature crash during a slow response                                |
| Invalid transaction amounts, blank custom fields, backdrop dismiss  | `refused_input.cy.ts`: Rejects invalid transaction amounts and blank custom fields and dismisses on backdrop |
| Blank profile names and invalid recurring bill inputs are refused   | `refused_input.cy.ts`: Rejects blank profile names and invalid recurring bill inputs                         |
| Task, event, and note modals stay open with an error on blank title | `refused_input.cy.ts`: Keeps task, event, and note modals open with an error on blank titles                 |
| The tasks are not called empty before they have loaded              | `loading.cy.ts`: Does not call the tasks empty before they have loaded                                       |
| The to-do page is not called empty before they have loaded          | `loading.cy.ts`: Does not call the to-do page empty before they have loaded                                  |
| The checklists are not called empty before they have loaded         | `loading.cy.ts`: Does not call the checklists empty before they have loaded                                  |
| The bills are not called empty before they have loaded              | `loading.cy.ts`: Does not call the bills empty before they have loaded                                       |
| The accounts are not called empty before they have loaded           | `loading.cy.ts`: Does not call the accounts empty before they have loaded                                    |
| The coming events are not called empty before they have loaded      | `loading.cy.ts`: Does not call the coming events empty before they have loaded                               |
| The repeating events are not called empty before they have loaded   | `loading.cy.ts`: Does not call the repeating events empty before they have loaded                            |
| The notes are not called empty before they have loaded              | `loading.cy.ts`: Does not call the notes empty before they have loaded                                       |
| The ledger are not called empty before they have loaded             | `loading.cy.ts`: Does not call the ledger empty before they have loaded                                      |
| The tasks are not called empty when they fail to load               | `loading.cy.ts`: Does not call the tasks empty when they cannot be loaded                                    |
| The to-do page is not called empty when they fail to load           | `loading.cy.ts`: Does not call the to-do page empty when they cannot be loaded                               |
| The checklists are not called empty when they fail to load          | `loading.cy.ts`: Does not call the checklists empty when they cannot be loaded                               |
| The bills are not called empty when they fail to load               | `loading.cy.ts`: Does not call the bills empty when they cannot be loaded                                    |
| The accounts are not called empty when they fail to load            | `loading.cy.ts`: Does not call the accounts empty when they cannot be loaded                                 |
| The coming events are not called empty when they fail to load       | `loading.cy.ts`: Does not call the coming events empty when they cannot be loaded                            |
| The repeating events are not called empty when they fail to load    | `loading.cy.ts`: Does not call the repeating events empty when they cannot be loaded                         |
| The notes are not called empty when they fail to load               | `loading.cy.ts`: Does not call the notes empty when they cannot be loaded                                    |
| The ledger are not called empty when they fail to load              | `loading.cy.ts`: Does not call the ledger empty when they cannot be loaded                                   |
| One list that fails does not hide the others                        | `loading.cy.ts`: Shows everything else when one list fails                                                   |
| Sample data is offered only once everything has loaded              | `loading.cy.ts`: Offers sample data only once everything has loaded                                          |
| Coming dates show before the events have loaded                     | `loading.cy.ts`: Lists what is coming before the events themselves have loaded                               |
| No amount is shown in the wrong currency                            | `loading.cy.ts`: Shows amounts only once the currency is known                                               |
| The transaction form waits for the accounts                         | `loading.cy.ts`: Opens the transaction form once the accounts have loaded                                    |
| The transaction form does not open without the accounts             | `loading.cy.ts`: Does not open the transaction form without the accounts                                     |
| A transfer is listed before the account names are known             | `loading.cy.ts`: Lists a transfer before the names of its accounts are known                                 |
| A late answer does not bring an old list back                       | `loading.cy.ts`: Ignores an answer that is older than the last one                                           |
| A late failure shows no error                                       | `loading.cy.ts`: Ignores a failure that is older than the last answer                                        |
| A later failure keeps what has loaded                               | `loading.cy.ts`: Keeps what has loaded when a later load fails                                               |
| An account deleted in another window is no longer chosen            | `loading.cy.ts`: Notices that another window has deleted the chosen account                                  |
| Changes from another window show on return                          | `loading.cy.ts`: Loads again when the person comes back to the window                                        |
| A refused change loads what is really saved                         | `loading.cy.ts`: Loads again after a refused change                                                          |
| A page left open overnight turns to the new day                     | `loading.cy.ts`: Turns to the new day when the page stays open overnight                                     |

## Book covers, navigation and reload

| Case                                                                    | Test                                                                                                    |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Side bookmark tabs reach all 6 chapters                                 | `navigation.cy.ts`: Navigates across all 6 chapters via side bookmark tabs                              |
| Closed cover opens the journal on Today                                 | `ui/navigation.spec.ts`: closed cover opens the journal on Today                                        |
| Tabs under the closed cover cannot take the focus                       | `ui/navigation.spec.ts`: tabs under the closed cover cannot take the focus                              |
| The closed book fits the window without a scrollbar                     | `ui/navigation.spec.ts`: the closed book needs no scrollbar                                             |
| The notebook fits the height a phone's browser shows                    | `ui/navigation.spec.ts`: the notebook fits what a phone browser shows                                   |
| No page of the notebook scrolls on a small phone                        | `ui/navigation.spec.ts`: every page of the notebook lies still on a small phone                         |
| No page of the notebook scrolls on a tablet                             | `ui/navigation.spec.ts`: every page of the notebook lies still on a tablet                              |
| Handwritten titles are not cut, on a page and in a form                 | `ui/navigation.spec.ts`: handwritten titles keep their tails and last letters                           |
| No height is taken from a phone's screen behind its bars                | `unit/web/styles.test.ts`: takes no height from behind the bars of a phone                              |
| A stall holds a movement where it is instead of skipping over it        | `unit/web/motion.test.ts`: holds a movement where it is through a stall                                 |
| A device that draws slowly takes at most half a second longer           | `unit/web/motion.test.ts`: lets a slow device take little longer                                        |
| The notebook is turned over from inside its back cover                  | `spreads.cy.ts`: Turns the notebook over from inside its back cover                                     |
| Nothing on the page jumps when the cover has opened                     | `ui/navigation.spec.ts`: nothing on the page moves when the cover has opened                            |
| Chapter tabs reach all six chapters (Playwright)                        | `ui/navigation.spec.ts`: the chapter tabs reach all six chapters                                        |
| Preserves chapter across reload, history navigation, and unknown routes | `navigation.cy.ts`: Preserves chapter across reload, history navigation, and unknown routes             |
| Unknown routes redirect to Today                                        | `ui/navigation.spec.ts`: unknown routes redirect to Today                                               |
| Direct hash opens each chapter                                          | `ui/navigation.spec.ts`: direct hash opens <page>                                                       |
| PC covers, silk ribbon bookmark, corner peels, and hashchange auto-open | `navigation.cy.ts`: Operates PC covers, silk ribbon bookmark, corner peels, and hashchange auto-open    |
| An unknown first address opens Today                                    | `navigation.cy.ts`: Opens Today when the first address is unknown                                       |
| The bookmark is remembered over a reload                                | `navigation.cy.ts`: Remembers the bookmark over a reload                                                |
| Dragging the edge closes the book                                       | `navigation.cy.ts`: Closes the book by dragging its edge                                                |
| Short phone page fits, and stays put under the keyboard                 | `navigation.cy.ts`: Fits the notebook to a short phone, also under the keyboard                         |
| Tablet notebook by cover button, corners and rolled page                | `navigation.cy.ts`: Turns the tablet notebook by its cover button, corners and rolled page              |
| Corner peels turn pages on a phone, within a section and beyond         | `ui/navigation.spec.ts`: corner peels turn pages forward and backward                                   |
| Every spread of the book is new, numbered and fits                      | `ui/spreads.spec.ts`: every spread of the book is a new pair of pages that fits                         |
| A long list is ruled off until its last page                            | `ui/spreads.spec.ts`: a list is ruled off until its last page                                           |
| A list that ends on the left leaves the right page blank                | `ui/spreads.spec.ts`: a list that ends on the left leaves the right page blank                          |
| Only the first page of a chapter holds its tab                          | `ui/spreads.spec.ts`: a tab stays with the first page of its chapter                                    |
| A tab and an address open a first page                                  | `ui/spreads.spec.ts`: a tab and an address open a first page                                            |
| Every spread is numbered up to the back cover                           | `spreads.cy.ts`: Numbers every spread up to the back cover                                              |
| Rules between pages and blank pages (Cypress)                           | `spreads.cy.ts`: Rules off a list until its last page and leaves the odd page blank                     |
| Tabs stay with first pages (Cypress)                                    | `spreads.cy.ts`: Keeps each tab with the first page of its chapter                                      |
| A long list of income goes on over the leaf                             | `spreads.cy.ts`: Writes a long list of income on the next spread                                        |
| The notebook writes checklists in one column                            | `spreads.cy.ts`: Writes the checklists of the notebook in the order they were made                      |
| Money pages of the notebook have addresses                              | `spreads.cy.ts`: Gives the pages of Money their addresses on the notebook                               |
| The phone turns page by page and the tab moves to the top               | `spreads.cy.ts`: Turns through the pages of a section on a phone                                        |
| The tablet turns page by page and the tab moves to the top              | `spreads.cy.ts`: Turns through the pages of a section on a tablet                                       |
| The back of the notebook turns its own pages                            | `spreads.cy.ts`: Turns the pages on the back of the notebook by themselves                              |
| A day and the notes can be used on the back                             | `spreads.cy.ts`: Writes a day and pages the notes on the back of the notebook                           |
| A tab on the back of the notebook does not turn it over                 | `spreads.cy.ts`: Stays on the back of the notebook when a tab there is pressed                          |
| An account is changed on the page it was picked from                    | `spreads.cy.ts`: Changes an account on the page of the notebook it was picked from                      |
| The longest names fit the pages of <page>                               | `ui/limits.spec.ts`: <page> fits them on the pages of the book                                          |
| Bookmark ribbon reopens the bookmarked chapter                          | `ui/navigation.spec.ts`: bookmark ribbon reopens the bookmarked chapter                                 |
| The writing and rules follow the curve of the page                      | `ui/navigation.spec.ts`: rows follow the curve of the page                                              |
| The ribbon marks a page and hangs towards it                            | `ui/navigation.spec.ts`: the ribbon marks a page and hangs towards it                                   |
| Tablet and phone spiral pad covers, back-side flips, and resize         | `navigation.cy.ts`: Operates tablet and phone spiral pad covers, back-side flips, and responsive resize |
| Chapter tabs work from the keyboard                                     | `ui/navigation.spec.ts`: chapter tabs work from the keyboard                                            |
| A task can be added with the keyboard alone                             | `keyboard.cy.ts`: Adds a task with the keyboard alone                                                   |
| Escape closes one thing at a time                                       | `keyboard.cy.ts`: Closes one thing at a time with Escape                                                |
| The ledger can be filtered with the arrow keys                          | `keyboard.cy.ts`: Filters the ledger with the arrow keys                                                |
| After a delete the focus moves to the next row                          | `keyboard.cy.ts`: Moves the focus to the next row after a delete                                        |
| After a delete the focus moves to the next item                         | `keyboard.cy.ts`: Moves the focus to the next item of a checklist after a delete                        |
| The focus stays on the page when a button goes away                     | `keyboard.cy.ts`: Keeps the focus on the page when a button goes away                                   |
| A second visit in the same session goes on at the last page             | `navigation.cy.ts`: Opens the last page on a second visit                                               |
| A dark device gets the dark theme until one is picked                   | `settings.cy.ts`: Follows a dark device until a theme is picked                                         |
| Old addresses lead to the page with the content                         | `navigation.cy.ts`: Leads old addresses to the page that holds the content                              |
| A bookmark saved as a number still works                                | `navigation.cy.ts`: Understands a bookmark saved as a number                                            |
| The yearly line counts only the bills of this year                      | `dashboard.cy.ts`: Counts only the bills of this year                                                   |
| The currency menu says that amounts stay the same                       | `settings.cy.ts`: Says that amounts are not converted                                                   |
| Nothing behind the closed cover can be reached (phone)                  | `a11y/accessibility.spec.ts`: the closed cover is accessible on a phone                                 |
| Nothing behind the closed cover can be reached                          | `a11y/accessibility.spec.ts`: the closed cover is accessible on a computer                              |
| A page turns only when it is pulled far enough                          | `motion/book.spec.ts`: a page turns only when it is pulled far enough                                   |
| A shut book rehearses its cover unseen, until the page is used          | `motion/book.spec.ts`: the shut book rehearses its cover until it is used                               |
| A rehearsal nobody interrupts goes by itself                            | `motion/book.spec.ts`: the rehearsal of a book left alone ends by itself                                |
| Open on front during a riffle opens the chapter that was picked         | `motion/notebook.spec.ts`: open on front during a riffle opens the chapter picked                       |
| An address gone to while pages riffle is where the book stays           | `motion/notebook.spec.ts`: an address changed during a riffle is not written over                       |
| With less motion asked for, a tab opens its chapter with no turn        | `motion/notebook.spec.ts`: a tab opens its chapter at once when less motion is asked for                |
| The bookmark stays at a side while a page is up                         | `motion/book.spec.ts`: the bookmark stays out of the middle of a turning page                           |
| A loose bookmark is not seen across a turning page                      | `motion/book.spec.ts`: a loose bookmark is not seen across a page held halfway                          |
| Turning back carries the bookmark to the other side                     | `motion/book.spec.ts`: the bookmark goes to the other side when a page is turned back                   |
| Taking hold of a page moves only its corner                             | `motion/book.spec.ts`: taking hold of a page leaves the rest of the book as it was                      |
| Pulling the bookmark up or down marks the page                          | `motion/book.spec.ts`: pulling the bookmark marks the open page                                         |
| A far turn takes a few leaves and their tabs                            | `motion/book.spec.ts`: a far turn takes a few leaves and their tabs                                     |
| A leaf within a long list has no tab                                    | `motion/book.spec.ts`: a leaf within a long list has no tab                                             |
| Back returns from a turn over many pages at once                        | `motion/book.spec.ts`: one press of Back undoes a turn over many pages                                  |
| The closing cover shows the journal name as typed                       | `motion/book.spec.ts`: the closing cover shows the name as it was typed                                 |
| Closing the book from the keyboard keeps the focus                      | `navigation.cy.ts`: Closes the book from the keyboard and keeps the focus                               |
| Closing and opening keep the keyboard focus                             | `motion/book.spec.ts`: the keyboard focus stays in the book                                             |
| The book fills the height of the screen                                 | `motion/book.spec.ts`: the book fills the height of the screen                                          |
| The diary's front cover is pulled open                                  | `motion/diaryUse.spec.ts`: the front cover is pulled open                                               |
| The diary closes by hand and its bookmark opens it                      | `motion/diaryUse.spec.ts`: the diary closes by hand and its bookmark opens it again                     |
| The diary's back cover closes and opens by hand                         | `motion/diaryUse.spec.ts`: the back cover closes and opens by hand                                      |
| The outer corners of the diary pull its covers shut                     | `motion/diaryUse.spec.ts`: the outer corners pull the covers shut                                       |
| The last page rolls over to the back cover                              | `motion/notebook.spec.ts`: the last page rolls over to the back cover                                   |
| The front cover comes down on the first page                            | `motion/notebook.spec.ts`: the front cover comes down on the first page                                 |
| A scrolled page keeps its place                                         | `motion/notebook.spec.ts`: a scrolled page keeps its place                                              |
| The other side shows while the notebook is turned                       | `motion/notebook.spec.ts`: the other side shows while the notebook is turned over                       |
| A notebook let go too early stays on its side                           | `motion/notebook.spec.ts`: a notebook let go too early stays on its side                                |
| A pull let go early on the back keeps its page                          | `motion/notebook.spec.ts`: a back page let go early stays where it was                                  |
| Two quick presses turn two pages of the notebook                        | `motion/notebook.spec.ts`: two quick presses turn two pages                                             |
| Two quick presses turn two pages of a list on its back                  | `motion/notebook.spec.ts`: two quick presses turn two pages of a list on the back                       |
| The rolled page works from the keyboard                                 | `motion/notebook.spec.ts`: the rolled page works from the keyboard                                      |
| Dragging up turns through a section before the next one                 | `motion/notebook.spec.ts`: dragging up turns through a section and then to the next                     |
| The tabs drag the pages of their section                                | `motion/notebook.spec.ts`: the tabs drag the pages of their section                                     |
| The rim pulls the closed notebook open                                  | `motion/notebook.spec.ts`: the rim pulls the notebook open                                              |
| A finger on the page moves nothing, and turns it from its foot          | `motion/notebook.spec.ts`: a swipe leaves the page where it is, and one from its foot turns it          |
| A phone is read to its end by finger, turned over and back              | `motion/notebookUse.spec.ts`: reads to the end, turns over and comes back on a phone                    |
| A small phone is read to its end by finger, turned over and back        | `motion/notebookUse.spec.ts`: reads to the end, turns over and comes back on a small phone              |
| A tablet is read to its end by finger, turned over and back             | `motion/notebookUse.spec.ts`: reads to the end, turns over and comes back on a tablet                   |
| The last page follows the finger that pulls it, and can be let go       | `motion/notebookUse.spec.ts`: the last page follows a finger and goes back when it is let go early      |
| The bare leather where the tabs were turns the page                     | `motion/notebookUse.spec.ts`: the leather without tabs turns the page                                   |
| Nothing can be scrolled while the notebook is in the air                | `motion/notebookUse.spec.ts`: a notebook in the air adds nothing to scroll to                           |
| The curl of the notebook stays on the edge of its page                  | `motion/notebook.spec.ts`: the curl of the foot stays on the edge of the page                           |
| Nothing moves when reduced motion is asked for                          | `ui/navigation.spec.ts`: nothing moves when reduced motion is asked for                                 |
| Lists fill the pages of the notebook on a small phone                   | `motion/fullPages.spec.ts`: every page of the notebook is filled on a small phone                       |
| Lists fill the pages of the notebook on a phone                         | `motion/fullPages.spec.ts`: every page of the notebook is filled on a phone                             |
| Lists fill the pages of the notebook on a tall phone                    | `motion/fullPages.spec.ts`: every page of the notebook is filled on a tall phone                        |
| Lists fill the pages of the notebook on a tablet                        | `motion/fullPages.spec.ts`: every page of the notebook is filled on a tablet                            |
| Lists fill the pages of the notebook on a large tablet                  | `motion/fullPages.spec.ts`: every page of the notebook is filled on a large tablet                      |
| With less motion the diary opens, turns and shuts at once               | `motion/lessMotion.spec.ts`: the diary opens, turns and shuts at once with less motion                  |
| With less motion the notebook does too, on both sides                   | `motion/lessMotion.spec.ts`: the notebook opens, turns and shuts at once with less motion               |
| A pulled cover opens without a swing with less motion                   | `motion/lessMotion.spec.ts`: a pulled cover opens without a swing with less motion                      |
| Less motion asked for while a page is held lands it                     | `motion/lessMotion.spec.ts`: a held page lands at once when less motion is asked for meanwhile          |
| The same for a page of the notebook                                     | `motion/lessMotion.spec.ts`: a held notebook page lands at once too                                     |
| A cover pulled off the edge of the book opens by itself                 | `motion/lessMotion.spec.ts`: a cover pulled past the edge of the book opens by itself                   |
| The right button of the mouse moves no paper                            | `motion/lessMotion.spec.ts`: the right button of the mouse moves no paper                               |
| A page pulled off the book turns by itself                              | `motion/brokenOff.spec.ts`: a page pulled past the edge of the book turns by itself                     |
| A bookmark is pulled up to take it off the page                         | `motion/brokenOff.spec.ts`: pulling the bookmark up takes it off the page                               |
| A tab pulled under the shut notebook opens its chapter                  | `motion/brokenOff.spec.ts`: a tab pulled under the shut notebook opens its chapter                      |
| Nothing stays rolled over the rings on the first page                   | `motion/brokenOff.spec.ts`: the roll at the rings goes with the last page that is turned back           |

## Two windows and API rules

| Case                                                                  | Test                                                                            |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Each browser workspace has its own data                               | `api/workspaces.spec.ts`: workspaces do not share data                          |
| A window keeps its profile when another one switches                  | `ui/settings.spec.ts`: a window keeps its profile when another one switches     |
| The last profile is open after the browser was closed                 | `ui/settings.spec.ts`: the last profile is open after the browser was closed    |
| The README's way to run the app can save                              | `devServer.test.ts`: saves what its own page sends                              |
| A late answer never replaces a newer one                              | `useBook.test.ts`: never lets the answer of an older load replace a newer one   |
| The pages load again when midnight has passed                         | `useBook.test.ts`: loads again when midnight has passed, for the new day        |
| Repeating dates stay in order and in range, for any schedule          | `properties.test.ts`: stay in order, inside the range and before the end        |
| Any range of repeating dates gives the same as its two parts          | `properties.test.ts`: are the same for a whole range and for its two parts      |
| Any amount that is shown can be typed back                            | `properties.test.ts`: reads every amount that it writes                         |
| A transfer never changes what the accounts hold together              | `properties.test.ts`: never appears or goes away when it moves between accounts |
| Two bills on the same day can both be paid                            | `api.test.ts`: pays two bills that are due on the same day                      |
| A payment cannot move to a day its bill is not due                    | `api.test.ts`: cannot move a payment to a day its bill is not due               |
| A bill is not overdue on the day it is due                            | `api.test.ts`: does not call a bill overdue on the day it is due                |
| A change that adds tests passes the comparison with the branch before | `testsKept.test.ts`: finds nothing when a test is added                         |
| A test that is gone stops a change                                    | `testsKept.test.ts`: finds a test that is gone                                  |
| An exact check that became a loose one stops a change                 | `testsKept.test.ts`: finds an exact check that became a loose one               |
| A lower coverage limit stops a change                                 | `testsKept.test.ts`: finds coverage with a lower limit                          |
| A bill's payment cannot become a transfer                             | `api.test.ts`: refuses to turn the payment of a bill into a transfer            |
| Demo transport isolates separate browser profiles                     | `browser.test.ts`: keeps separate workspaces isolated and starts new ones empty |
| Changes arriving together are all kept                                | `api.test.ts`: keeps every change when two items are changed at once            |
| Saved data that cannot be read is reported as a server fault          | `api.test.ts`: does not blame the request for saved data that cannot be read    |

## Phone width, long text and accessibility

| Case                                                                                 | Test                                                               |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| No page scrolls sideways and longest names/amounts stay inside cards                 | `ui/limits.spec.ts`: <page> holds the longest names and amounts    |
| On a narrow phone every amount stays whole and buttons stay in the card              | `ui/limits.spec.ts`: <page> holds them at 375 pixels               |
| With everyday data a narrow phone breaks no short word and keeps row buttons in line | `ui/limits.spec.ts`: <page> keeps everyday rows tidy at 375 pixels |
| Every chapter passes accessibility checks                                            | `a11y/accessibility.spec.ts`: <page> is accessible                 |

## Demo without a server

| Case                                                                | Test                                                                                         |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| A first visit shows sample data                                     | `demo/demo.spec.ts`: a first visit shows the sample data                                     |
| What a visitor already has is not replaced                          | `demo/demo.spec.ts`: leaves saved data alone                                                 |
| Clear workspace stays deleted over reloads                          | `demo/demo.spec.ts`: clear workspace stays deleted                                           |
| A journal entry is kept in the browser over a reload                | `demo/demo.spec.ts`: keeps a journal entry after a reload                                    |
| Data is kept in the browser over a reload                           | `demo/demo.spec.ts`: keeps a task after a reload                                             |
| Two windows saving at once lose nothing                             | `demo/demo.spec.ts`: keeps what two windows add at once                                      |
| Separate journal profiles stay isolated in the demo                 | `demo/demo.spec.ts`: keeps separate journal profiles isolated in the demo                    |
| Data saved by an earlier visit moves to the new place on the device | `browser.test.ts`: moves what an earlier visit left in localStorage, and keeps no copy there |
| Works with no network once open                                     | `demo/demo.spec.ts`: keeps working without a network                                         |
| Bad input is refused as the server does                             | `demo/demo.spec.ts`: refuses bad input like the server does                                  |
| A device that cannot open its database at first recovers            | `browser.test.ts`: recovers on a later request after opening fails once                      |

## Selenium

| Case                                             | Test                                                                                                 |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| A day is written, opened again and emptied       | `selenium/specs/journal.test.ts`: saves each day as it is written and opens an earlier one           |
| A checklist is used, reset and deleted           | `selenium/specs/checklists.test.ts`: tracks progress, resets and deletes a checklist                 |
| Balances and totals stay right as money moves    | `selenium/specs/money.test.ts`: keeps balances, filters and dashboard totals right as money moves    |
| A bill is added, paid and deleted                | `selenium/specs/money.test.ts`: adds a recurring bill, marks it paid on Today and deletes it         |
| Notes are pinned, searched, edited and deleted   | `selenium/specs/notes.test.ts`: pins, searches, edits and deletes sticky notes                       |
| Events are added, edited and deleted             | `selenium/specs/schedule.test.ts`: adds, edits and deletes recurring and all-day events              |
| The cover opens and profiles keep their own data | `selenium/specs/schedule.test.ts`: opens the closed cover and isolates journal profiles and currency |
| Tasks are added, edited, ticked and deleted      | `selenium/specs/tasks.test.ts`: adds, edits, ticks, reopens and deletes tasks                        |

## Not tested

- Speed: `tests/load/api.js` (k6) measures the API with 20 people at once. It has limits, not named tests.
- The same field of one item changed in two windows: the last one that is saved stays.
- The Tab key in Safari, which leaves links and buttons out unless a setting is on.
- Thousands of rows on one page.
- A real phone or tablet: their sizes and touch are imitated by a desktop browser.
- Dragging a page by hand on a slow device. The page turns are tested with a stopped clock.
