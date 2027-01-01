import type { BookView } from './bookView';
import { padPageHead } from './padPageHead';

/**
 * The two halves of the chapter, one below the other, or the list that goes on.
 * @param view - What the book is drawn from.
 * @returns What it shows.
 */
export function padSpread(view: BookView) {
    const { isPhone, spread, sheet } = view;
    // Keeps the last row clear of the page corner.
    const foot = <div className="h-9 shrink-0" />;
    if (sheet.half || sheet.left || !spread.right) {
        return (
            <div className="flex min-h-0 flex-1 flex-col">
                {sheet.half === 'right' ? spread.right : spread.left}
                {foot}
            </div>
        );
    }
    return (
        <div className={`flex min-h-0 flex-1 flex-col ${isPhone ? 'gap-3' : 'gap-4'}`}>
            <div className="flex shrink-0 flex-col">{spread.left}</div>
            <div className="flex min-h-0 flex-1 flex-col border-t border-[var(--paper-border)] pt-3">
                {spread.right}
                {foot}
            </div>
        </div>
    );
}

/**
 * The page that lies on the front of the pad.
 * @param view - What the book is drawn from.
 * @returns What it shows.
 */
export function padFrontPage(view: BookView) {
    const { isPhone, noticeLine, errorBanner } = view;
    return (
        <section
            id="pad-live"
            data-half={view.sheet.half}
            data-chapter={view.activeCh.label}
            className={`paper-sheet-single relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto rounded-t-xl rounded-b-md sm:rounded-t-2xl ${isPhone ? 'p-3 pt-6' : 'p-4 pt-7'} pb-0`}
        >
            {padPageHead(view, '')}
            {noticeLine}
            {errorBanner}
            {padSpread(view)}
        </section>
    );
}

/**
 * A page that is turned to the back of the pad.
 * @param view - What the book is drawn from.
 * @returns What it shows.
 */
export function padBackPage(view: BookView) {
    const { isPhone, activeCh, bringToFront, noticeLine, errorBanner, sheet, backPages, turnBackPage } = view;
    return (
        <section
            id="pad-live"
            data-half={view.sheet.half}
            data-chapter={view.activeCh.label}
            className={`paper-sheet-single relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto rounded-t-xl rounded-b-md sm:rounded-t-2xl ${isPhone ? 'p-3 pt-6' : 'p-4 pt-7'} pb-0`}
        >
            {padPageHead(view, 'Turned · ')}
            <div
                data-test="pad-back-banner"
                className="mb-1.5 flex h-[38px] shrink-0 items-center justify-between gap-2 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 text-xs text-[var(--accent-ink)]"
            >
                <span className="truncate font-semibold">
                    <span className="max-sm:sr-only">Turned page on back: </span>
                    <strong>
                        {activeCh.icon} {activeCh.label}
                    </strong>
                </span>
                {backPages > 1 && (
                    <span data-test="pad-back-pages" className="flex shrink-0 items-center gap-1 font-semibold">
                        <button
                            type="button"
                            data-test="pad-back-prev"
                            aria-label="Previous page of the chapter"
                            className="pad-back-step"
                            disabled={sheet.page === 0}
                            onClick={() => turnBackPage(-1)}
                        >
                            ‹
                        </button>
                        {sheet.page + 1} of {backPages}
                        <button
                            type="button"
                            data-test="pad-back-next"
                            aria-label="Next page of the chapter"
                            className="pad-back-step"
                            disabled={sheet.page === backPages - 1}
                            onClick={() => turnBackPage(1)}
                        >
                            ›
                        </button>
                    </span>
                )}
                <button
                    type="button"
                    data-test="pad-bring-front"
                    className="shrink-0 cursor-pointer rounded-md px-2.5 py-0.5 text-[12px] font-bold text-white fill-accent"
                    onClick={bringToFront}
                >
                    ← Open on Front
                </button>
            </div>
            {noticeLine}
            {errorBanner}
            {padSpread(view)}
        </section>
    );
}
