# Daybook

[![CI](https://github.com/syed-ahamed-g-s-mohideen/daybook/actions/workflows/ci.yml/badge.svg)](https://github.com/syed-ahamed-g-s-mohideen/daybook/actions/workflows/ci.yml)

A small planner for the day: schedule, to-do list, checklists, notes, a journal and money across several accounts,
with payments that repeat weekly, monthly or yearly. It is also an app for practising tests at every level.

[Live demo](https://syed-ahamed-g-s-mohideen.github.io/daybook/). The demo has no server: it runs the same API inside
the browser and keeps your data in that browser only.

Sign in with `Admin` / `Admin`, also written on the sign-in page, to open the book with the sample data. "Start a new
book" makes an account with an empty book of its own.

## Run it

Needs Node 24.

```bash
npm install
npm run dev:api     # API on http://localhost:4310
npm run dev:web     # page, in a second terminal
```

## How it is built

```text
shared/   rules: dates, repeats, money, balances, input schemas
server/   REST API (Hono) with accounts in SQLite, a JSON file per workspace, and its OpenAPI description
web/      React pages
```

The server, the unit tests and the demo use the same `shared` and `server` code. Money is stored as whole hundredths,
dates as `YYYY-MM-DD`. A `workspace` cookie separates data, so tests can run in parallel without seeing each other.

## Tests

| Level                    | Tool              | What it checks                                                                                   | Command                                               |
| ------------------------ | ----------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| Unit                     | Vitest            | rules, API and the page fold, 100% coverage, with made-up dates and amounts from fast-check      | `npm run test:unit`                                   |
| Tests of the unit tests  | StrykerJS         | plants a fault in the rules, the API or the fold and checks that a unit test fails; 95% at least | `npm run test:mutation`                               |
| API and contract         | Playwright        | API responses against `openapi.json`                                                             | `npm run test:api`                                    |
| End to end               | Playwright        | user journeys in Chromium, Firefox, WebKit and a phone size                                      | `npm run test:e2e`                                    |
| Page turns               | Playwright        | drags and covers with motion on and the clock stopped                                            | `npm run test:e2e`                                    |
| Accessibility            | axe in Playwright | WCAG 2.0, 2.1 and 2.2 AA on every page, in every theme                                           | `npm run test:e2e`                                    |
| End to end with coverage | Cypress           | the same app, 100% coverage of `web/src` but for the page turns, which have floors of their own  | `npm run test:cypress`, then `npm run coverage:check` |
| Critical paths           | Selenium          | money, recurring payments, to-do, checklists, notes, journal                                     | `npm run test:selenium`                               |
| Load                     | k6                | latency and error rate limits on the API                                                         | `npm run test:load`                                   |

Playwright needs its browsers once: `npx playwright install`. The load test needs k6 installed.

The same journeys appear in Playwright, Cypress and Selenium on purpose — see [the test strategy](docs/test-strategy.md)
for what each tool owns and how they compare. Automated axe scans check WCAG 2.2 AA rules but cannot judge focus order,
screen-reader phrasing, or visual hierarchy on their own.

[Use cases](USE_CASES.md): what a person does on each page, and the test that checks it.

## CI

Pushes to `main` and pull requests run lint, types, unit tests, the three browser suites and the load test. When all
pass on `main`, the demo is published to GitHub Pages and tested on the live page. The reports of that run are published
with it:

- [Playwright report](https://syed-ahamed-g-s-mohideen.github.io/daybook/report/)
- [Coverage of the pages in Cypress](https://syed-ahamed-g-s-mohideen.github.io/daybook/coverage/)
- [Planted faults and the tests that caught them](https://syed-ahamed-g-s-mohideen.github.io/daybook/mutation/)

A pull request also has its tests compared with those of the branch it goes to. The check fails when there are fewer
tests, a new `.skip`, a forced click, a fixed wait, a comment that hides code from coverage, a lower coverage limit, or
exact checks that became loose ones. A person can allow it with the label `tests-changed-on-purpose` and a line in the
description that starts with `Tests changed:` and gives the reason. The script is taken from the target branch, so a
change cannot loosen the check that judges it. `npx tsx scripts/check-tests-kept.ts <before> <after>` compares two
checkouts on your own machine.

## Limits

- Five wrong passwords in a row lock a name for a minute, and each one after that for twice as long, up to an hour. A
  forgotten password is replaced with the recovery code that is shown once at sign-up. No mail is sent, so an email
  address is not checked, and someone who has lost both the password and the code cannot get back in.
- Passwords are kept as salted PBKDF2 hashes, recovery codes as SHA-256 digests, and the session is an `HttpOnly`
  cookie. Anyone can sign in as `Admin`, which is never locked and has no recovery code.
- To limit cross-site tampering while running locally, the server binds to `localhost` by default (override with `HOST`)
  and refuses mutating requests whose `Origin` host does not match the `Host` header.
- Changing the currency symbol in Settings changes how amounts are formatted; stored amounts are not converted.
- Data is a JSON file per workspace, written atomically via a temporary file, without locking across server processes.
- Coverage shows which lines ran, not that every behaviour is right. The code that turns the pages by hand is not at
  100%: `scripts/check-coverage.ts` lists each of its files with the share that CI holds it to.
