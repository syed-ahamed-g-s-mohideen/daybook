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
            {padPageHead(view)}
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
    const { isPhone, noticeLine, errorBanner } = view;
    return (
        <section
            id="pad-live"
            data-half={view.sheet.half}
            data-chapter={view.activeCh.label}
            className={`paper-sheet-single relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto rounded-t-xl rounded-b-md sm:rounded-t-2xl ${isPhone ? 'p-3 pt-6' : 'p-4 pt-7'} pb-0`}
        >
            {padPageHead(view)}
            {noticeLine}
            {errorBanner}
            {padSpread(view)}
        </section>
    );
}
