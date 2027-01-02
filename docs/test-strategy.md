# Test strategy

Daybook runs five test tools on purpose: each layer owns a specific class of risk, and the same core user journeys
appear in Playwright, Cypress and Selenium so their trade-offs can be compared against one real application instead of
toy examples.

## What each tool is for

| Tool           | Scope in Daybook                                        | Primary risks owned                                                       | Command                                   |
| -------------- | ------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------- |
| **Vitest**     | `shared/` rules, `server/` Hono API, file & IDB stores  | Date/TZ math, schemas, CSRF, 100% shared & server coverage                | `npm run test:unit`                       |
| **Playwright** | Chromium, Firefox, WebKit, 375px phone, API, a11y, demo | Engine quirks, OpenAPI contract, WCAG 2 A/AA, multi-tab demo              | `npm run test:e2e`, `npm run test:api`    |
| **Cypress**    | Chrome UI on Istanbul-instrumented build                | Slow-network UX, stale-response races, 100% of web/src but the page turns | `npm run test:cypress` + `coverage:check` |
| **Selenium**   | Mocha + WebDriver on installed Chrome & Firefox         | Critical paths on installed browsers, W3C WebDriver polling               | `npm run test:selenium`                   |
| **k6**         | REST API under concurrent virtual users                 | Latency (p95), error rate (<1%) and checks under load                     | `npm run test:load`                       |

### Risk placement

- **Pure rules belong in Vitest, not browsers.** Calendar edge cases (29 February, month-end clamping, timezone
  rollovers across UTC, `Asia/Kolkata` and `America/New_York`), money hundredths, write concurrency, CSRF origin
  checks and input schema boundaries run in milliseconds and enforce 100% Istanbul coverage of `shared` and `server`.
- **Page turns belong in one Playwright project.** Every other project asks for reduced motion, so its tests do not wait
  for animations. The `motion` project keeps them on and stops the clock, to look at a page half way through a turn. The geometry of the fold has unit tests,
  so its 100% coverage is measured there and not in Cypress.
- **API contracts and cross-engine behavior belong in Playwright.** Every API response is validated against
  `openapi.json` with Ajv, accessibility runs with `@axe-core/playwright` across light and dark themes, browser-engine
  differences run in Chromium, Firefox, WebKit and 375px phone viewports, and post-deploy checks verify the offline
  GitHub Pages demo (`--project=demo`). The 6-chapter Open-Book UI covers `Today` with `To-do` and `Checklists` behind
  it, `Dashboard`, `Schedule`, `Notes`, and `Money` with `Month`, `Recurring` and `Accounts` behind it, and `Journal`.
- **One vocabulary for forms.** In all three tools a form or panel has one `configure*` method that takes one options
  object, where a field that is left out stays as it is, and a `check*` method that says what should be shown. The types
  of the options are shared in `tests/forms.ts`.
- **Network-fault UX and frontend coverage belong in Cypress.** Focused spec files backed by per-feature page objects
  (`appPage`, `checklistsPage`, `modalPage`, `todayPage`, `tasksPage`, `recurringPage`, `overviewPage`, `schedulePage`,
  `notesPage`, `accountsPage`, `transactionsPage`, `journalPage`, `settingsPage`) exercise deterministic `cy.intercept`
  holds (`holdRequest`, `holdFirst`, `failRequest`) across `loading.cy.ts`, `money_overview.cy.ts`, and
  `refused_input.cy.ts` while collecting Istanbul coverage on `web/src`. The order of answers itself is tested without a
  browser, in `tests/unit/useBook.test.ts`: there each request waits until the test answers it.
- **Selenium is intentionally lean.** Six critical-path specs (`money`, `tasks`, `notes`, `schedule`, `checklists`,
  `journal`) backed by per-feature page objects (`bookShell`, `modalPage`, `todayPage`, `tasksPage`, `recurringPage`,
  `accountsPage`, `overviewPage`, `transactionsPage`, `schedulePage`, `notesPage`, `checklistsPage`, `journalPage`)
  verify real installed Chrome and Firefox without duplicating negative branches already checked by Vitest, Playwright
  and Cypress.
- **k6 checks API behavior under concurrency.** Virtual users with isolated workspace cookies exercise writes and reads
  while enforcing `http_req_failed < 1%`, `p(95)` latency thresholds, and `checks > 99%`.

## Do the unit tests notice a fault?

The files that turn the pages are the exception to 100%. They used to be hidden from the report. Now they count, with
what the Playwright tests of dragged pages reach added to what Cypress reaches, and `scripts/check-coverage.ts` holds each
of them to its own floor. What covers them best is not the share but `motion/notebookUse.spec.ts`, which goes through the
whole notebook by finger and by tap, from the front cover to the back and over, on two phones and a tablet.

100% coverage says that a test ran each line, not that it would notice a mistake there. `npm run test:mutation` plants
about a thousand faults, one at a time, in `shared/`, the API and the fold geometry, and runs the unit tests against
each. On 31 December 2026 they caught 94.9% of them. The faults that got through led to new tests, and now it is 97.6%.
CI fails below 95%. Two of the gaps, both in lines with full coverage:

- **Two bills on the same day.** The rule that a due date is paid only once compares the bill and the date. With the
  bill left out of the comparison, nobody could pay the rent and the power bill that are both due on the 1st. Every test
  had one bill, so none failed.
- **`1,234,5` as an amount.** A comma may only group thousands or lakhs. Without the end of that rule, this typing
  mistake was read as 12,345. The tests tried commas in four wrong places, but not after a right one.

Most of the faults that are left change nothing a person could see, such as where the search for the next date starts.

## Comparing Playwright, Cypress and Selenium on the same two journeys

Two user journeys exist in all three browser suites so the tools can be compared apples-to-apples across the 6-chapter
book UI:

1. **To-do lifecycle (in Today chapter):** add tasks, tick one done, reload to confirm persistence, edit, reopen, and
   delete.
   - Playwright: `tests/playwright/ui/tasks.spec.ts` (using `TasksPage`)
   - Cypress: `cypress/e2e/tasks.cy.ts` (using `tasksPage` + `todayPage` + `modalPage`)
   - Selenium: `tests/selenium/specs/tasks.test.ts` (using `TasksPage`)
2. **Money & recurring bills lifecycle:** create accounts, record income/expense/transfer, filter ledger, view
   Dashboard overview, mark a recurring bill paid, and delete entries to restore balances.
   - Playwright: `tests/playwright/ui/money.spec.ts` (using `AccountsPage`, `TransactionsPage`, `RecurringPage`,
     `OverviewPage`, and `TodayPage`)
   - Cypress: `cypress/e2e/accounts.cy.ts`, `transactions.cy.ts`, `recurring.cy.ts`, `money_month.cy.ts`, and
     `money_overview.cy.ts`
   - Selenium: `tests/selenium/specs/money.test.ts` (using `AccountsPage`, `TransactionsPage`, `OverviewPage`, and
     `RecurringPage`)

### Measured on ten short journeys

Ten more journeys are written step for step the same in all three tools, without page objects, and run against one build
in the installed Chrome: `tests/playwright/compare`, `cypress/compare` and `tests/selenium/compare`. This is the
[run](https://github.com/syed-ahamed-g-s-mohideen/daybook/actions/runs/52961374552) of 31 December 2026 on one GitHub
runner, with every journey 50 times in each tool and one browser at a time:

| Tool       | Ten journeys, from a cold start | One journey in a long run |   Failed | Lines of code |
| ---------- | ------------------------------: | ------------------------: | -------: | ------------: |
| Playwright |                           6.8 s |                    0.62 s | 0 of 500 |            96 |
| Cypress    |                           8.0 s |                    0.56 s | 0 of 500 |           100 |
| Selenium   |                          12.8 s |                    1.21 s | 0 of 500 |           139 |

- **Flakiness decides nothing here.** None of the 1,500 runs failed. On a page that is served from the same machine, all
  three are steady when the waits are written well.
- **Speed is no reason to choose between Playwright and Cypress.** Playwright starts sooner and Cypress is a little
  quicker once it runs. Selenium takes about twice as long for each journey.
- **Selenium asks for about 45% more code** for the same steps, most of it for waiting and typing.
- **Not measured:** several browsers at once, a slow network, and how long it takes to find the cause of a failure.

`REPEAT=50 npm run test:compare` measures again, and so does the workflow "Compare the browser tools".

| Dimension                | Playwright                                        | Cypress                                          | Selenium (WebDriver + Mocha)                       |
| ------------------------ | ------------------------------------------------- | ------------------------------------------------ | -------------------------------------------------- |
| **Code & harness size**  | Built-in fixtures, API, clock, multi-tab and axe  | Concise chains + small network/coverage helpers  | Small specs + custom wait/input helpers            |
| **Wait model**           | Auto-waiting locators & web-first assertions      | Retryable command queue + `cy.intercept` aliases | Manual `waitFor`/`verifyShows` stale-retry loops   |
| **Failure debugging**    | HTML report + full trace viewer (DOM + network)   | CI screenshots + interactive time-travel runner  | Manual `afterEach` screenshots + assertion diffs   |
| **CI footprint & speed** | Fast parallel workers; 30 min budget (4 engines)  | Serial Chrome + Istanbul coverage; 20 min budget | Fast 4-spec matrix (15 min); heavier per-test boot |
| **Unique strength here** | Real WebKit/Firefox, contract, a11y, offline demo | Deterministic slow-network holds + `web/src` cov | Drives unmodified installed Chrome & Firefox       |

## What I would pick for a new team

For a new web product team, I would standardize on **Vitest + Playwright + k6** and skip maintaining three parallel UI
runners:

- **Vitest** gives sub-second feedback on business rules, API handlers and data stores with strict coverage.
- **Playwright** covers cross-browser UI (Chromium, Firefox, WebKit, mobile), API contract checks, accessibility
  (`@axe-core/playwright`), multi-tab flows and network interception in one toolchain with superior CI trace debugging.
- **k6** validates API latency and throughput limits under realistic concurrent load without tying load tests to browser
  tooling.

I would only add **Cypress** if a team already has strong Cypress expertise and wants its interactive runner or Istanbul
coverage pipeline, and I would only pick **Selenium** when an organization already standardizes on Selenium Grid or has
compliance requirements around unmodified W3C WebDriver browsers.
