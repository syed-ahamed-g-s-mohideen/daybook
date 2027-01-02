import type { BookView } from './bookView';
import { FlipIcon } from '../icons';
import { SectionTabs } from '../book/SectionTabs';
import { ADDRESSED } from './chapters';

/**
 * What stands at the top of a page of the pad: on the front the name, the chapter and the buttons; on the back, in
 * the same room, the way through the chapter and back to the front. Then the parts of a chapter that has them.
 * @param view - What the book is drawn from.
 * @returns What it shows.
 */
export function padPageHead(view: BookView) {
    const { isPhone, activeCh, themeButton, resetButton, profileDropdown } = view;
    const { padSide, coverState, spreadNow, spreadCount, padTurnedCount, flipPadOver } = view;
    const { frontIdx, safeBackIdx, subPages, onSubPageTurn } = view;
    const { bringToFront, backPages, backPage, turnBackPage } = view;
    const partsKey = ADDRESSED[padSide === 'back' ? safeBackIdx : frontIdx]?.key;
    // Offered once a page has gone over to the back, and on the back to come round again. The button says which
    // in words, since a sign alone does not tell that a notebook can be turned over.
    const isBack = padSide === 'back';
    const flipWords = isBack ? 'To front' : 'Flip over';
    // Starts with the words that show, so that speaking them presses it.
    const flipName = `${flipWords}: turn the notebook ${isBack ? 'back to the front' : 'over'}`;
    // The front of the pad numbers its pages, as the book of a computer does.
    const number = padSide === 'front' && coverState === 'open' ? `p. ${spreadNow + 1} of ${spreadCount}` : '';
    const flipButton = (
        <button
            type="button"
            data-test="pad-flip-icon"
            aria-label={flipName}
            title={flipName}
            className="pad-flip-button"
            onClick={() => flipPadOver(1)}
        >
            <FlipIcon />
            <span>{flipWords}</span>
        </button>
    );
    const backRow = (
        <div
            data-test="pad-back-banner"
            className="mb-3 flex h-[39px] shrink-0 items-center justify-between gap-1 border-b border-[var(--paper-border)] pb-2 text-xs"
        >
            {flipButton}
            <span className="truncate font-semibold max-sm:sr-only">
                <span className="sr-only">Turned page on back: </span>
                {activeCh.icon} {activeCh.label}
            </span>
            {backPages > 1 && (
                <span data-test="pad-back-pages" className="flex shrink-0 items-center gap-1 font-semibold">
                    <button
                        type="button"
                        data-test="pad-back-prev"
                        aria-label="Previous page of the chapter"
                        className="pad-back-step"
                        aria-disabled={backPage === 0}
                        onClick={() => backPage > 0 && turnBackPage(-1)}
                    >
                        ‹
                    </button>
                    {backPage + 1} of {backPages}
                    <button
                        type="button"
                        data-test="pad-back-next"
                        aria-label="Next page of the chapter"
                        className="pad-back-step"
                        aria-disabled={backPage === backPages - 1}
                        onClick={() => backPage < backPages - 1 && turnBackPage(1)}
                    >
                        ›
                    </button>
                </span>
            )}
            <button
                type="button"
                data-test="pad-bring-front"
                className="min-h-[30px] shrink-0 cursor-pointer rounded-md px-2 text-[12px] font-bold text-white fill-accent"
                onClick={bringToFront}
            >
                ← Open on Front
            </button>
        </div>
    );
    return (
        <>
            {isBack ? (
                backRow
            ) : (
                <div className="mb-3 flex shrink-0 flex-nowrap items-center justify-between gap-1 border-b border-[var(--paper-border)] pb-2">
                    <div className="flex min-w-0 shrink-0 items-center gap-1.5">
                        <span
                            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold text-white shadow-xs sm:h-7 sm:w-7 sm:rounded-lg fill-accent"
                            aria-hidden
                        >
                            D
                        </span>
                        <div className="leading-tight">
                            <h1 className="inline font-serif text-sm font-bold tracking-tight sm:text-base">Daybook</h1>
                            {!isPhone && (
                                <span className="ml-1.5 font-mono text-[12px] text-[var(--ink-muted)]">
                                    {activeCh.label}
                                </span>
                            )}
                            <span
                                data-test="page-number"
                                className="block font-mono text-[12px] text-[var(--ink-muted)]"
                            >
                                {number}
                            </span>
                        </div>
                    </div>
                    <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
                        {padTurnedCount > 0 && flipButton}
                        {themeButton}
                        {resetButton}
                        {profileDropdown}
                    </div>
                </div>
            )}
            {partsKey && (
                <div className="mb-2.5 flex shrink-0">
                    <SectionTabs pageKey={partsKey} current={subPages[partsKey]} onSubPageTurn={onSubPageTurn} />
                </div>
            )}
        </>
    );
}
