# Daybook

[![CI](https://github.com/syed-ahamed-g-s-mohideen/daybook/actions/workflows/ci.yml/badge.svg)](https://github.com/syed-ahamed-g-s-mohideen/daybook/actions/workflows/ci.yml)

A small planner for the day: schedule, to-do list, checklists, notes and money across several accounts, with
payments that repeat weekly, monthly or yearly. It is also an app for practising tests at every level.

[Live demo](https://syed-ahamed-g-s-mohideen.github.io/daybook/). The demo has no server: it runs the same API inside
the browser and keeps your data in that browser only. A first visit starts with sample data.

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
server/   REST API (Hono) with a JSON file per workspace, and its OpenAPI description
web/      React pages
```

The server, the unit tests and the demo use the same `shared` and `server` code. Money is stored as whole hundredths,
dates as `YYYY-MM-DD`. A `workspace` cookie separates data, so tests can run in parallel without seeing each other.

## Tests

| Level                    | Tool              | What it checks                                              | Command                                               |
| ------------------------ | ----------------- | ----------------------------------------------------------- | ----------------------------------------------------- |
| Unit                     | Vitest            | rules and API, 100% coverage of `shared` and `server`       | `npm run test:unit`                                   |
| API and contract         | Playwright        | API responses against `openapi.json`                        | `npm run test:api`                                    |
| End to end               | Playwright        | user journeys in Chromium, Firefox, WebKit and a phone size | `npm run test:e2e`                                    |
| Accessibility            | axe in Playwright | WCAG 2 A and AA on every page, light and dark               | `npm run test:e2e`                                    |
| End to end with coverage | Cypress           | the same app, 100% coverage of `web/src`                    | `npm run test:cypress`, then `npm run coverage:check` |
| Critical paths           | Selenium          | money, recurring payments, to-do, checklists, notes         | `npm run test:selenium`                               |
| Load                     | k6                | latency and error rate limits on the API                    | `npm run test:load`                                   |

Playwright needs its browsers once: `npx playwright install`. The load test needs k6 installed.

The same journeys appear in Playwright, Cypress and Selenium on purpose, to compare how each tool handles them.

[Use cases](USE_CASES.md): what a person does on each page, and the test that checks it.

## CI

Pushes to `main` and pull requests run lint, types, unit tests, the three browser suites and the load test. When all
pass on `main`, the demo is published to GitHub Pages and tested on the live page.

## Limits

- There are no sign-ins. A workspace cookie keeps data apart but does not protect it.
- To limit cross-site tampering while running locally, the server binds to `localhost` by default (override with `HOST`)
  and refuses mutating requests whose `Origin` host does not match the `Host` header.
- Data is a JSON file per workspace, without locking across server processes.
- Coverage shows which lines ran, not that every behaviour is right.
