# March's figures under April

## What a person saw

On the page for a month, press "Mark paid" on a bill in March, and go to April before the payment has been saved. April
opens. A moment later the page still says April, but the totals are those of March. They stay until the window gets the
focus again.

It takes a slow connection or a quick person, but then wrong amounts of money stay on the screen, and nothing looks
broken.

## Why

After each change, the page loaded its figures again. The button had kept the load function of the month in which it was
pressed. So the page loaded March when the payment was saved, and as the newest request it won over April's answer.

There was protection against late answers, and it worked as it was written: only the newest request counts. The newest
request was the wrong one.

## Why no test noticed

A test checked that a late answer is ignored when a person goes from one month to the next. It covered two loads. It did
not cover a save, followed by a change of month, followed by the load that the save starts. Each step was tested and the
order was not.

## The test

It does not wait for luck. It holds the save back, and lets go of it when April is on the screen:

```ts
const release = holdFirst('POST', '/api/transactions');
overviewPage.markPaid('Rent');

overviewPage.showMonth('2026-04');
overviewPage.verifyTotals({ ...NOTHING, toPay: '₹500.00' });

release();
waitMonth();

overviewPage.verifyTotals({ ...NOTHING, toPay: '₹500.00' });
```

It fails every time on the old code. See commit `38c937d` for the whole test and the fix, which reloads the month that is
open now and not the one of the button.

## What changed since

The pages of the book now load all their parts with one function, [useBook.ts](../../web/src/useBook.ts), and only the
newest request may change what is shown. The tests in `cypress/e2e/loading.cy.ts` hold answers back in the same way, to
check that an old answer or an old failure never replaces a newer one.
