# Test strategy

Daybook runs five test tools on purpose: each layer owns a specific class of risk, and the same core user journeys
appear in Playwright, Cypress and Selenium so their trade-offs can be compared against one real application instead of
toy examples.

## What each tool is for

| Tool           | Scope in Daybook                                        | Primary risks owned                                          | Command                                   |
| -------------- | ------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------- |
| **Vitest**     | `shared/` rules, `server/` Hono API, file & IDB stores  | Date/TZ math, schemas, CSRF, 100% shared & server coverage   | `npm run test:unit`                       |
| **Playwright** | Chromium, Firefox, WebKit, 375px phone, API, a11y, demo | Engine quirks, OpenAPI contract, WCAG 2 A/AA, multi-tab demo | `npm run test:e2e`, `npm run test:api`    |
| **Cypress**    | Chrome UI on Istanbul-instrumented build                | Slow-network UX, stale-response races, 100% web/src coverage | `npm run test:cypress` + `coverage:check` |
| **Selenium**   | Mocha + WebDriver on installed Chrome & Firefox         | Critical paths on installed browsers, W3C WebDriver polling  | `npm run test:selenium`                   |
| **k6**         | REST API under concurrent virtual users                 | Latency (p95), error rate (<1%) and checks under load        | `npm run test:load`                       |

### Risk placement

- **Pure rules belong in Vitest, not browsers.** Calendar edge cases (29 February, month-end clamping, timezone
  rollovers across UTC, `Asia/Kolkata` and `America/New_York`), money hundredths, write concurrency, CSRF origin
  checks and input schema boundaries run in milliseconds and enforce 100% Istanbul coverage of `shared` and `server`.
- **API contracts and cross-engine behavior belong in Playwright.** Every API response is validated against
  `openapi.json` with Ajv, accessibility runs with `@axe-core/playwright` across light and dark themes, browser-engine
  differences run in Chromium, Firefox, WebKit and 375px phone viewports, and post-deploy checks verify the offline
  GitHub Pages demo (`--project=demo`).
- **Network-fault UX and frontend coverage belong in Cypress.** Deterministic `cy.intercept` holds (`holdRequest`,
  `failRequest`) make race conditions (double-clicks, switching months mid-save, failing loads, focus retention during
  saves) reproducible while collecting Istanbul coverage on `web/src`.
- **Selenium is intentionally lean.** Five critical-path journeys (`money`, `tasks`, `checklists`, `notes`) verify real
  installed Chrome and Firefox without duplicating negative branches already checked by Vitest, Playwright and Cypress.
- **k6 checks API behavior under concurrency.** Virtual users with isolated workspace cookies exercise writes and reads
  while enforcing `http_req_failed < 1%`, `p(95)` latency thresholds, and `checks > 99%`.

## Comparing Playwright, Cypress and Selenium on the same two journeys

Two user journeys exist in all three browser suites so the tools can be compared apples-to-apples:

1. **To-do lifecycle:** add tasks, tick one done, filter Open/Done, reload to confirm persistence, untick, and delete.
   - Playwright: `tests/playwright/ui/tasks.spec.ts` (96 lines across 6 tests; ~55 lines for the core lifecycle with API
     seeding)
   - Cypress: `cypress/e2e/tasks.cy.ts` (269 lines across 14 tests; ~28 lines for the core smoke journey, plus
     slow-network and failure-recovery specs)
   - Selenium: `tests/selenium/specs/tasks.test.ts` (36 lines for the single journey, backed by 108 lines of custom wait
     and React-safe input helpers in `tests/selenium/utils/element.ts`)
2. **Checklists lifecycle:** create a list with items, tick items, confirm progress survives reload, untick all, delete
   an item and the list.
   - Playwright: `tests/playwright/ui/checklists.spec.ts` (171 lines across 9 tests, including two-window sync via
     `context.newPage()` and slow-save locking via `page.route`)
   - Cypress: `cypress/e2e/checklists.cy.ts` (185 lines across 9 tests, including `holdRequest` locking and focus tests)
   - Selenium: `tests/selenium/specs/checklists.test.ts` (34 lines for the core real-browser journey)

| Dimension                | Playwright                                        | Cypress                                          | Selenium (WebDriver + Mocha)                       |
| ------------------------ | ------------------------------------------------- | ------------------------------------------------ | -------------------------------------------------- |
| **Code & harness size**  | Built-in fixtures, API, clock, multi-tab and axe  | Concise chains + small network/coverage helpers  | Small specs + 108-line custom wait/input layer     |
| **Wait model**           | Auto-waiting locators & web-first assertions      | Retryable command queue + `cy.intercept` aliases | Manual `waitFor`/`verifyShows` stale-retry loops   |
| **Failure debugging**    | HTML report + full trace viewer (DOM + network)   | CI screenshots + interactive time-travel runner  | Manual `afterEach` screenshots + assertion diffs   |
| **CI footprint & speed** | Fast parallel workers; 30 min budget (4 engines)  | Serial Chrome + Istanbul coverage; 20 min budget | Fast 5-test matrix (15 min); heavier per-test boot |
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
