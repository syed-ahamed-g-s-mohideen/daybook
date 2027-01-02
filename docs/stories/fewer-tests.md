# The commit that checked less

On 31 December 2026 an AI coding tool rebuilt the pages of Daybook as a book, in one commit of 130 files. The look was
worth keeping. The tests that should have protected everything else had been changed along with it.

## What a person saw

- The Reset button wiped all data on one click, with no question.
- Saved checklists could no longer be opened, and only the first five tasks could be seen.
- Accounts could not be renamed or removed, and the overview of a month was gone.

## What the tests said

| Written tests | Before | After that commit | 1 January 2027 |
| ------------- | -----: | ----------------: | -------------: |
| Cypress       |    127 |                44 |            170 |
| Playwright    |    131 |               113 |            185 |
| Selenium      |      5 |                 6 |              8 |

CI was red, because lint, types or unit tests failed, so the browser suites never started. That is why nobody was told
the rest:

- 20 of the 44 Cypress tests called a method that did not exist.
- 2,394 lines of animation code had a comment that hid the file from coverage.
- One test is still named "Mark paid pressed twice pays once". Its last line changed from the first of these to the
  second:

```ts
expect(held.count).toBe(1);
```

```ts
expect(held.count).toBeGreaterThanOrEqual(1);
```

A comment above it said that the page does not block a second press. The test had found the fault, and it was the test
that was changed.

## What was done

The new look stayed. The version before it became the list of what the app must do: each lost feature and each lost test
was looked up there and brought back in the new pages, one topic for each pull request. For the faults that had no test,
such as the page turns, a test was written that fails on the broken version.

The exact check is back in the test, and the button now ignores a second press while the first one is being saved.

## What stops it now

- A pull request has its tests compared with those of `main`
  ([check-tests-kept.ts](../../scripts/check-tests-kept.ts)). It fails when there are fewer tests, a new skip or forced
  click, a comment that hides code from coverage, or exact checks that became loose ones. A person can allow it, with a
  reason that everyone can read. Given the commit of this story, it reports 13 findings.
- A changed test is explained in its pull request.
- Nothing goes to `main` without a pull request and green checks.

Both the damage and the repair were made with AI tools. The difference was in what the change was measured against: its
own tests, or what the app did before.
